// ═══════════════════════════════════════════════════════════════════════════
// SITE DRAFT — writes a business's site copy (and queues its photos). Shared
// by the website builder's "Generate" and the new-business questionnaire.
// ═══════════════════════════════════════════════════════════════════════════
import { GoogleGenAI } from '@google/genai';
import { adminDb } from '@/lib/firebase/admin';
import { getSite, saveSite, consumeQuota } from '@/lib/sites/store';
import { researchBusinessSite, ResearchError } from '@/lib/sites/research';
import { writeSiteContent } from '@/lib/sites/writer';
import { sanitizeLang, sanitizeTemplate, sanitizeTypeface, slotsFor } from '@/lib/sites/schema';
import { resolveGeminiKey } from '@/lib/ai/geminiKey';
import { IMAGE_PROVIDER, queueFlowRender } from '@/lib/sites/images';

export class SiteDraftError extends Error {
    constructor(message, status) { super(message); this.status = status; }
}

// softResearch: if the business website can't be read, carry on without it
// (the questionnaire) instead of failing (the builder, where the owner typed it).
export async function generateSiteDraft(business, { uid = null, sourceUrl = '', notes = '', lang, template, softResearch = false } = {}) {
    const current = await getSite(business);
    const siteLang = sanitizeLang(lang || current.lang || business.language);
    const siteTemplate = sanitizeTemplate(template || current.template);

    if (!sourceUrl && !business.knowledge_base && !business.description) {
        throw new SiteDraftError('Add the business website, or fill in the agent description first.', 400);
    }
    const apiKey = resolveGeminiKey(business);
    if (!apiKey) throw new SiteDraftError('AI is not configured for this business.', 503);
    if (!(await consumeQuota(business.id, 'generations'))) {
        throw new SiteDraftError('Daily limit for site generations reached. Try again tomorrow.', 429);
    }

    let source = null;
    if (sourceUrl) {
        try {
            source = await researchBusinessSite(sourceUrl);
        } catch (e) {
            if (!(e instanceof ResearchError)) throw e;
            if (!softResearch) throw new SiteDraftError(e.message, 422);
        }
    }

    // What the owner chose in the questionnaire (goal, tone, assistant name)
    // carries into every regeneration, ahead of any notes typed in the builder.
    const allNotes = [business.onboarding?.writer_notes, notes].filter(Boolean).join('\n').slice(0, 1500);
    const ai = new GoogleGenAI({ apiKey });
    const result = await writeSiteContent({ ai, business, source, notes: allNotes, lang: siteLang });
    const content = { ...result.content };
    if (business.onboarding?.agent_name) content.agent_name = business.onboarding.agent_name;

    await saveSite(business.id, {
        business_id: business.id,
        slug: business.slug,
        template: siteTemplate,
        lang: siteLang,
        content,
        palette: current.palette_locked ? current.palette : result.palette,
        typeface: current.typeface_locked ? sanitizeTypeface(current.typeface) : sanitizeTypeface(result.typeface),
        image_prompts: result.image_prompts,
        warnings: result.warnings,
        knowledge_summary: result.knowledge_summary,
        source_url: source?.url || '',
        source_pages: source?.pages || [],
        generated_at: new Date().toISOString(),
    }, uid);

    // Give the voice agent the same facts as the site, but never overwrite
    // a knowledge base the owner already wrote.
    let knowledgeBaseFilled = false;
    if (!String(business.knowledge_base || '').trim() && result.knowledge_summary) {
        await adminDb.collection('businesses').doc(business.id).update({ knowledge_base: result.knowledge_summary });
        knowledgeBaseFilled = true;
    }

    return {
        site: await getSite(business),
        imageSlots: slotsFor(siteTemplate),
        knowledgeBaseFilled,
        pagesRead: source?.pages || [],
    };
}

// Queues every photo the site's template needs with the Google Flow worker.
// Flow provider only: Gemini renders are made one request at a time from the
// builder, since each takes most of a function's time limit.
export async function queueSitePhotos(business, site, uid = null) {
    if (IMAGE_PROVIDER !== 'flow') return 0;
    const jobs = {};
    for (const slot of slotsFor(site.template)) {
        const prompt = String(site.image_prompts?.[slot] || '').trim();
        if (!prompt) continue;
        if (!(await consumeQuota(business.id, 'images'))) break;
        const id = await queueFlowRender(adminDb, { businessId: business.id, slot, prompt, uid });
        jobs[slot] = { id, status: 'queued', at: new Date().toISOString(), error: '' };
    }
    if (Object.keys(jobs).length) await saveSite(business.id, { image_jobs: jobs }, uid);
    return Object.keys(jobs).length;
}

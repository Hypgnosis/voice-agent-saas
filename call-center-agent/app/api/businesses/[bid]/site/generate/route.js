// POST: read the business's website and write the site copy.
// Photos are generated afterwards, one per request, by ../image — each step
// stays short enough for a serverless function's time limit.

import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { handleAuthError } from '@/lib/auth/verifySession';
import { requireSiteAccess, getSite, saveSite, consumeQuota, editorSite } from '@/lib/sites/store';
import { researchBusinessSite, ResearchError } from '@/lib/sites/research';
import { writeSiteContent } from '@/lib/sites/writer';
import { sanitizeLang, sanitizeTemplate, slotsFor } from '@/lib/sites/schema';
import { resolveGeminiKey } from '@/lib/ai/geminiKey';
import { adminDb } from '@/lib/firebase/admin';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request, { params }) {
    let session, business;
    try {
        const { bid } = await params;
        ({ session, business } = await requireSiteAccess(request, bid));
    } catch (e) {
        return handleAuthError(e);
    }

    try {
        const body = await request.json().catch(() => ({}));
        const sourceUrl = String(body.source_url || '').trim();
        const notes = String(body.notes || '').slice(0, 1500);
        const current = await getSite(business);
        const lang = sanitizeLang(body.lang || current.lang || business.language);
        const template = sanitizeTemplate(body.template || current.template);

        if (!sourceUrl && !business.knowledge_base && !business.description) {
            return NextResponse.json({ error: 'Add the business website, or fill in the agent description first.' }, { status: 400 });
        }
        const apiKey = resolveGeminiKey(business);
        if (!apiKey) return NextResponse.json({ error: 'AI is not configured for this business.' }, { status: 503 });
        if (!(await consumeQuota(business.id, 'generations'))) {
            return NextResponse.json({ error: 'Daily limit for site generations reached. Try again tomorrow.' }, { status: 429 });
        }

        let source = null;
        if (sourceUrl) {
            try {
                source = await researchBusinessSite(sourceUrl);
            } catch (e) {
                if (e instanceof ResearchError) return NextResponse.json({ error: e.message }, { status: 422 });
                throw e;
            }
        }

        const ai = new GoogleGenAI({ apiKey });
        const result = await writeSiteContent({ ai, business, source, notes, lang });

        await saveSite(business.id, {
            business_id: business.id,
            slug: business.slug,
            template,
            lang,
            content: result.content,
            palette: result.palette,
            image_prompts: result.image_prompts,
            warnings: result.warnings,
            knowledge_summary: result.knowledge_summary,
            source_url: source?.url || '',
            source_pages: source?.pages || [],
            generated_at: new Date().toISOString(),
        }, session.uid);

        // Give the voice agent the same facts as the site, but never overwrite
        // a knowledge base the owner already wrote.
        let knowledgeBaseFilled = false;
        if (!String(business.knowledge_base || '').trim() && result.knowledge_summary) {
            await adminDb.collection('businesses').doc(business.id).update({ knowledge_base: result.knowledge_summary });
            knowledgeBaseFilled = true;
        }

        const site = await getSite(business);
        return NextResponse.json({
            site: editorSite(site),
            image_slots: slotsFor(template),
            knowledge_base_filled: knowledgeBaseFilled,
            pages_read: source?.pages || [],
        });
    } catch (e) {
        console.error('POST /api/businesses/[bid]/site/generate error:', String(e?.message || e).slice(0, 500));
        if (e?.status === 429) {
            return NextResponse.json({ error: "Google's AI quota for this key is used up for the moment. Try again later, or add a paid key under AI Credentials." }, { status: 429 });
        }
        return NextResponse.json({ error: 'Could not generate the site. Try again in a minute.' }, { status: 502 });
    }
}

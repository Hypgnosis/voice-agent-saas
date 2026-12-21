// ═══════════════════════════════════════════════════════════════════════════
// ONBOARDING — questionnaire links and new businesses made from answers.
//   onboarding_invites/{token}  one link: who made it, language, how many
//                               businesses it may create, and what it created.
// A link's token is its document id: 32 random characters, so it can't be
// guessed. Public routes only ever look a link up by its exact token.
// ═══════════════════════════════════════════════════════════════════════════
import crypto from 'node:crypto';
import { adminDb } from '@/lib/firebase/admin';
import { composeBusiness } from '@/lib/onboarding/answers';
import { emptyContent } from '@/lib/sites/schema';

export const INVITES = 'onboarding_invites';
export const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
export const SUBMISSION_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const BID_RE = /^[A-Za-z0-9_-]{1,128}$/;

export const newToken = () => crypto.randomBytes(24).toString('base64url');
export const newPreviewKey = () => crypto.randomBytes(18).toString('base64url');

export function sameKey(given, want) {
    if (!given || !want) return false;
    const a = Buffer.from(String(given));
    const b = Buffer.from(String(want));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// open | used | expired | revoked | not_found
export function inviteState(data, now = Date.now()) {
    if (!data) return 'not_found';
    if (data.status === 'revoked') return 'revoked';
    if (data.expires_at && Date.parse(data.expires_at) < now) return 'expired';
    if ((data.uses || 0) >= (data.max_uses || 1)) return 'used';
    return 'open';
}

export async function uniqueSlug(base) {
    const taken = async (s) => !(await adminDb.collection('businesses').where('slug', '==', s).limit(1).get()).empty;
    for (let i = 1; i <= 4; i += 1) {
        const s = i === 1 ? base : `${base}-${i}`;
        if (!(await taken(s))) return s;
    }
    return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

// Builds the business and site documents for one questionnaire. Nothing is
// written here, so the caller can write them together with the link update.
export async function prepareBusiness(answers, { ownerUid, source, inviteToken = '', submissionId = '' }) {
    const p = composeBusiness(answers);
    const slug = await uniqueSlug(p.slugBase);
    const ref = adminDb.collection('businesses').doc();
    const now = new Date().toISOString();
    const previewKey = newPreviewKey();

    const business = {
        name: p.name,
        slug,
        description: p.description,
        knowledge_base: p.knowledge_base,
        greeting: p.greeting,
        voice_en: 'en-US-AriaNeural',
        voice_es: 'es-MX-DaliaNeural',
        language: p.language,
        phone_number: p.phone_number,
        whatsapp_number: '',
        whatsapp_number_id: '',
        // Shown as the site's WhatsApp button; replaced by the Meta number once WhatsApp is connected.
        whatsapp_display_number: p.whatsapp_display_number,
        timezone: p.timezone,
        integrations: { calendar_api_key: '', calendar_id: '', event_type_id: '', gemini_api_key: '', whatsapp_access_token: '' },
        owner_uid: ownerUid,
        active: true,
        created_at: now,
        call_count: 0,
        source,
        onboarding: {
            answers,
            owner: answers.owner,
            wants: answers.channels,
            agent_name: p.agent_name,
            writer_notes: p.writer_notes,
            website: p.website,
            invite: inviteToken,
            submission_id: submissionId,
            submitted_at: now,
            builds: 0,
        },
    };

    const site = {
        business_id: ref.id,
        slug,
        template: p.template,
        palette: p.palette === 'auto' ? 'sage' : p.palette,
        palette_locked: p.palette !== 'auto',
        lang: p.lang,
        content: { ...emptyContent(), brand_name: p.name, agent_name: p.agent_name },
        images: {},
        image_prompts: {},
        image_jobs: {},
        warnings: [],
        source_url: '',
        published: false,
        preview_key: previewKey,
        created_at: now,
        updated_at: now,
    };

    return {
        ref,
        siteRef: adminDb.collection('sites').doc(ref.id),
        business,
        site,
        result: { business_id: ref.id, slug, key: previewKey, agent_name: p.agent_name, lang: p.lang, name: p.name },
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// SITE STORE — Firestore access for generated sites (collection "sites")
// ═══════════════════════════════════════════════════════════════════════════
// One site per business: sites/{businessId}. Access follows the portal's
// rule: admins, the business owner, or a user whose tenant_ids include it.
// ═══════════════════════════════════════════════════════════════════════════

import { adminDb } from '@/lib/firebase/admin';
import { verifySession } from '@/lib/auth/verifySession';
import { emptyContent, DEFAULT_TEMPLATE } from '@/lib/sites/schema';

// Daily per-business caps on paid AI calls.
export const DAILY_LIMITS = { generations: 12, images: 40 };

function httpError(message, status) {
    return Object.assign(new Error(message), { status, isAuthError: true });
}

export async function requireSiteAccess(request, businessId) {
    const session = await verifySession(request);
    if (!adminDb) throw httpError('Database unavailable', 503);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(businessId || '')) throw httpError('Not found', 404);
    const doc = await adminDb.collection('businesses').doc(businessId).get();
    if (!doc.exists) throw httpError('Not found', 404);
    const business = { id: doc.id, ...doc.data() };
    const allowed = session.role === 'admin' || business.owner_uid === session.uid || session.tenant_ids.includes(doc.id);
    if (!allowed) throw httpError('Access denied — you do not own this resource', 403);
    return { session, business };
}

export function newSite(business) {
    return {
        business_id: business.id,
        slug: business.slug,
        template: DEFAULT_TEMPLATE,
        palette: 'sage',
        typeface: 'luxe',
        lang: String(business.language || '').toLowerCase().startsWith('es') ? 'es' : 'en',
        content: emptyContent(),
        images: {},
        image_prompts: {},
        image_jobs: {},
        warnings: [],
        source_url: '',
        published: false,
        // The business's logo (an asset URL), chapter pages, other languages
        // and 3D depth maps (lib/sites/pages.js).
        logo: '',
        pages: [],
        i18n: {},
        depth_maps: {},
    };
}

export async function getSite(business) {
    const snap = await adminDb.collection('sites').doc(business.id).get();
    return snap.exists ? { ...newSite(business), ...snap.data() } : newSite(business);
}

export async function saveSite(businessId, patch, uid) {
    await adminDb.collection('sites').doc(businessId).set(
        { ...patch, updated_at: new Date().toISOString(), updated_by: uid || null },
        { merge: true },
    );
}

// Counts one use of `kind` against today's cap. Returns false when the cap
// is reached. Transactional so parallel image requests can't overshoot.
export async function consumeQuota(businessId, kind) {
    const ref = adminDb.collection('sites').doc(businessId);
    const today = new Date().toISOString().slice(0, 10);
    return adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const usage = snap.exists ? snap.data().usage || {} : {};
        const counts = usage.day === today ? usage : { day: today, generations: 0, images: 0 };
        if ((counts[kind] || 0) >= DAILY_LIMITS[kind]) return false;
        tx.set(ref, { usage: { ...counts, [kind]: (counts[kind] || 0) + 1 } }, { merge: true });
        return true;
    });
}

// Public lookup for /s/[slug]: active business + its published site.
export async function getPublishedSiteBySlug(slug) {
    if (!adminDb || !/^[a-z0-9-]{1,80}$/i.test(slug || '')) return null;
    const snap = await adminDb.collection('businesses')
        .where('slug', '==', slug)
        .where('active', '==', true)
        .limit(1)
        .get();
    if (snap.empty) return null;
    const business = { id: snap.docs[0].id, ...snap.docs[0].data() };
    const siteSnap = await adminDb.collection('sites').doc(business.id).get();
    if (!siteSnap.exists || siteSnap.data().published !== true) return null;
    return { business, site: { ...newSite(business), ...siteSnap.data() } };
}

// The fields the owner's editor needs.
export function editorSite(site) {
    const { business_id, slug, template, palette, typeface, lang, content, images, image_prompts, image_jobs, warnings, source_url, published, updated_at, usage, preview_key } = site;
    return { business_id, slug, template, palette, typeface, lang, content, images, image_prompts, image_jobs, warnings, source_url, published, updated_at, usage, preview_key: preview_key || '' };
}

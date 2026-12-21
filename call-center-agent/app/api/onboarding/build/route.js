// POST /api/onboarding/build  { business_id } — admins: write the website
// draft for a business made by the questionnaire and queue its photos.

import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { handleAuthError } from '@/lib/auth/verifySession';
import { requireAdmin } from '@/lib/onboarding/admin';
import { BID_RE } from '@/lib/onboarding/create';
import { generateSiteDraft, queueSitePhotos, SiteDraftError } from '@/lib/sites/generate';
import { IMAGE_PROVIDER } from '@/lib/sites/images';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request) {
    let session;
    try {
        session = await requireAdmin(request);
    } catch (e) {
        return handleAuthError(e);
    }
    const body = await request.json().catch(() => ({}));
    const bid = String(body.business_id || '');
    if (!BID_RE.test(bid)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const snap = await adminDb.collection('businesses').doc(bid).get();
    if (!snap.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const business = { id: snap.id, ...snap.data() };

    try {
        await snap.ref.update({ 'onboarding.builds': FieldValue.increment(1) });
        const draft = await generateSiteDraft(business, { uid: session.uid, sourceUrl: business.onboarding?.website || '', softResearch: true });
        const photos = await queueSitePhotos(business, draft.site, session.uid);
        return NextResponse.json({
            ok: true,
            preview_path: `/preview/${bid}?k=${encodeURIComponent(draft.site.preview_key || '')}`,
            photos_queued: photos,
            image_provider: IMAGE_PROVIDER,
            agent_name: draft.site.content?.agent_name || '',
            headline: draft.site.content?.hero_headline || '',
        });
    } catch (e) {
        if (e instanceof SiteDraftError) return NextResponse.json({ error: e.message }, { status: e.status });
        console.error('POST /api/onboarding/build error:', String(e?.message || e).slice(0, 400));
        if (e?.status === 429) return NextResponse.json({ error: "Google's AI quota is used up for the moment. Open the website builder and try again later." }, { status: 429 });
        return NextResponse.json({ error: "The agent is ready, but the site couldn't be written right now. Open the website builder and press Generate." }, { status: 502 });
    }
}

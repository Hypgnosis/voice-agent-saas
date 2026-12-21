// POST /api/start/:token/build  { business_id, key }
// After the questionnaire: writes the new business's website draft and queues
// its photos. Allowed for the business this link created, with the preview
// key handed back at submission, and at most twice (one retry).

import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { BID_RE, INVITES, TOKEN_RE, sameKey } from '@/lib/onboarding/create';
import { getSite } from '@/lib/sites/store';
import { generateSiteDraft, queueSitePhotos, SiteDraftError } from '@/lib/sites/generate';
import { IMAGE_PROVIDER } from '@/lib/sites/images';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BUILDS = 2;

export async function POST(request, { params }) {
    const { token } = await params;
    if (!adminDb) return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
    const { success } = await checkRateLimit(`start:${getClientIp(request)}`);
    if (!success) return NextResponse.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });

    const body = await request.json().catch(() => ({}));
    const bid = String(body.business_id || '');
    if (!TOKEN_RE.test(token || '') || !BID_RE.test(bid)) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const [invite, bizSnap] = await Promise.all([
        adminDb.collection(INVITES).doc(token).get(),
        adminDb.collection('businesses').doc(bid).get(),
    ]);
    if (!invite.exists || invite.data().status === 'revoked' || !(invite.data().business_ids || []).includes(bid) || !bizSnap.exists) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const business = { id: bizSnap.id, ...bizSnap.data() };
    const current = await getSite(business);
    if (!sameKey(body.key, current.preview_key)) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const es = current.lang === 'es';
    const done = (site, photos) => NextResponse.json({
        ok: true,
        preview_path: `/preview/${bid}?k=${encodeURIComponent(current.preview_key)}`,
        photos_queued: photos,
        image_provider: IMAGE_PROVIDER,
        agent_name: site.content?.agent_name || '',
        headline: site.content?.hero_headline || '',
    });

    // Already written (a reload, or the second tab): hand back what exists.
    if (current.content?.hero_headline) {
        const queued = Object.values(current.image_jobs || {}).length;
        return done(current, queued);
    }
    if ((business.onboarding?.builds || 0) >= MAX_BUILDS) {
        return NextResponse.json({ error: es ? 'Su sitio se terminará en la revisión con nuestro equipo.' : 'Your site will be finished during the review with our team.' }, { status: 429 });
    }

    await bizSnap.ref.update({ 'onboarding.builds': FieldValue.increment(1) });
    try {
        const draft = await generateSiteDraft(business, {
            sourceUrl: business.onboarding?.website || '',
            softResearch: true,
        });
        const photos = await queueSitePhotos(business, draft.site);
        return done(draft.site, photos);
    } catch (e) {
        if (!(e instanceof SiteDraftError)) console.error('POST /api/start/build error:', String(e?.message || e).slice(0, 400));
        return NextResponse.json({
            error: es ? 'No pudimos diseñar el sitio en este momento. Su recepcionista ya está lista; terminaremos el sitio con usted.' : "We couldn't design the site right now. Your receptionist is ready; we'll finish the site with you.",
        }, { status: e?.status === 429 ? 429 : 502 });
    }
}

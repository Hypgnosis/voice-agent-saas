// POST /api/onboarding/submit  { answers } — an admin fills the questionnaire
// for a business (guided "New agent"). Same result as the public link, but
// owned by the admin and with the owner's contact details optional.

import { NextResponse } from 'next/server';
import { handleAuthError } from '@/lib/auth/verifySession';
import { sanitizeAnswers, missingAnswers } from '@/lib/onboarding/answers';
import { prepareBusiness } from '@/lib/onboarding/create';
import { requireAdmin } from '@/lib/onboarding/admin';
import { adminDb } from '@/lib/firebase/admin';

export const dynamic = 'force-dynamic';

export async function POST(request) {
    let session;
    try {
        session = await requireAdmin(request);
    } catch (e) {
        return handleAuthError(e);
    }
    try {
        const body = await request.json().catch(() => ({}));
        const answers = sanitizeAnswers(body.answers);
        const missing = missingAnswers(answers, { requireOwner: false });
        if (missing) return NextResponse.json({ error: missing }, { status: 400 });
        const prepared = await prepareBusiness(answers, { ownerUid: session.uid, source: 'guided' });
        const batch = adminDb.batch();
        batch.set(prepared.ref, prepared.business);
        batch.set(prepared.siteRef, prepared.site);
        await batch.commit();
        return NextResponse.json(prepared.result, { status: 201 });
    } catch (e) {
        console.error('POST /api/onboarding/submit error:', String(e?.message || e).slice(0, 300));
        return NextResponse.json({ error: 'Could not create the agent. Try again.' }, { status: 500 });
    }
}

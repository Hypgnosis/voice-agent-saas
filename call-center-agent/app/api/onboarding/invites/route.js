// Questionnaire links (admins).
//   GET   list the newest links and what each one created
//   POST  { label?, business_name?, lang, max_uses, days } -> a new link

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { handleAuthError } from '@/lib/auth/verifySession';
import { INVITES, newToken } from '@/lib/onboarding/create';
import { inviteView, requireAdmin } from '@/lib/onboarding/admin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        await requireAdmin(request);
        const snap = await adminDb.collection(INVITES).orderBy('created_at', 'desc').limit(100).get();
        return NextResponse.json({ invites: snap.docs.map((doc) => inviteView(doc.id, doc.data())) });
    } catch (e) {
        return handleAuthError(e);
    }
}

export async function POST(request) {
    try {
        const session = await requireAdmin(request);
        const body = await request.json().catch(() => ({}));
        const maxUses = Math.min(25, Math.max(1, parseInt(body.max_uses, 10) || 1));
        const days = Math.min(90, Math.max(1, parseInt(body.days, 10) || 30));
        const now = new Date();
        const token = newToken();
        const doc = {
            label: String(body.label || '').trim().slice(0, 80),
            prefill_name: String(body.business_name || '').trim().slice(0, 80),
            lang: body.lang === 'es' ? 'es' : 'en',
            max_uses: maxUses,
            uses: 0,
            status: 'open',
            business_ids: [],
            submissions: {},
            created_by: session.uid,
            created_by_email: session.email || '',
            created_at: now.toISOString(),
            expires_at: new Date(now.getTime() + days * 86400000).toISOString(),
        };
        await adminDb.collection(INVITES).doc(token).set(doc);
        return NextResponse.json({ invite: inviteView(token, doc) }, { status: 201 });
    } catch (e) {
        return handleAuthError(e);
    }
}

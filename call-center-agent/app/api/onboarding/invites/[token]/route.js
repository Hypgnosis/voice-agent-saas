// DELETE /api/onboarding/invites/:token — turn a questionnaire link off (admins).
// Businesses it already created are kept.

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { handleAuthError } from '@/lib/auth/verifySession';
import { INVITES, TOKEN_RE } from '@/lib/onboarding/create';
import { inviteView, requireAdmin } from '@/lib/onboarding/admin';

export const dynamic = 'force-dynamic';

export async function DELETE(request, { params }) {
    try {
        const session = await requireAdmin(request);
        const { token } = await params;
        if (!TOKEN_RE.test(token || '')) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        const ref = adminDb.collection(INVITES).doc(token);
        const snap = await ref.get();
        if (!snap.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        await ref.update({ status: 'revoked', revoked_at: new Date().toISOString(), revoked_by: session.uid });
        return NextResponse.json({ invite: inviteView(token, { ...snap.data(), status: 'revoked' }) });
    } catch (e) {
        return handleAuthError(e);
    }
}

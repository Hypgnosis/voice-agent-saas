// Helpers for the admin side of onboarding (links, guided setup, owner access).
import { adminDb } from '@/lib/firebase/admin';
import { verifySession } from '@/lib/auth/verifySession';
import { inviteState } from '@/lib/onboarding/create';

export async function requireAdmin(request) {
    const session = await verifySession(request);
    if (session.role !== 'admin') throw Object.assign(new Error('Admin access required'), { status: 403, isAuthError: true });
    if (!adminDb) throw Object.assign(new Error('Database unavailable'), { status: 503, isAuthError: true });
    return session;
}

export function inviteView(id, d) {
    const submissions = Object.values(d.submissions || {}).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return {
        token: id,
        label: d.label || '',
        prefill_name: d.prefill_name || '',
        lang: d.lang === 'es' ? 'es' : 'en',
        uses: d.uses || 0,
        max_uses: d.max_uses || 1,
        state: inviteState(d),
        created_at: d.created_at,
        created_by_email: d.created_by_email || '',
        expires_at: d.expires_at,
        submissions,
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// OWNER ACCESS (admins) — who can sign in to this business's dashboard.
//   GET     people with access, and the contact from the questionnaire
//   POST    { email, name } -> creates their login if needed, gives access,
//           and returns a one-hour "choose your password" link
//   DELETE  { uid } -> removes their access to this business
// Access is the Users/{uid}.tenant_ids list that verifySession reads.
// ═══════════════════════════════════════════════════════════════════════════
import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '@/lib/firebase/admin';
import { handleAuthError } from '@/lib/auth/verifySession';
import { requireAdmin } from '@/lib/onboarding/admin';
import { BID_RE, newPreviewKey } from '@/lib/onboarding/create';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function loadBusiness(params) {
    const { bid } = await params;
    if (!BID_RE.test(bid || '')) return null;
    const snap = await adminDb.collection('businesses').doc(bid).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
}

async function people(bid) {
    const snap = await adminDb.collection('Users').where('tenant_ids', 'array-contains', bid).limit(25).get();
    const rows = snap.docs.map((d) => ({ uid: d.id, email: d.data().email || '', name: d.data().name || '', role: d.data().role || 'client' }));
    const missing = rows.filter((r) => !r.email).map((r) => ({ uid: r.uid }));
    if (missing.length && adminAuth) {
        const found = await adminAuth.getUsers(missing).catch(() => ({ users: [] }));
        for (const u of found.users) {
            const row = rows.find((r) => r.uid === u.uid);
            if (row) row.email = u.email || '';
        }
    }
    return rows;
}

export async function GET(request, { params }) {
    try {
        await requireAdmin(request);
        const business = await loadBusiness(params);
        if (!business) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        // The site draft's private preview link, created on first use.
        const siteRef = adminDb.collection('sites').doc(business.id);
        const site = await siteRef.get();
        let previewKey = site.exists ? site.data().preview_key : '';
        if (!previewKey) {
            previewKey = newPreviewKey();
            await siteRef.set({ business_id: business.id, slug: business.slug, preview_key: previewKey }, { merge: true });
        }
        return NextResponse.json({
            people: await people(business.id),
            contact: business.onboarding?.owner || null,
            source: business.source || '',
            wants: business.onboarding?.wants || null,
            lang: String(business.language || '').startsWith('es') ? 'es' : 'en',
            preview_path: `/preview/${business.id}?k=${encodeURIComponent(previewKey)}`,
            site_ready: Boolean(site.exists && site.data().content?.hero_headline),
            published: Boolean(site.exists && site.data().published),
        });
    } catch (e) {
        return handleAuthError(e);
    }
}

export async function POST(request, { params }) {
    try {
        const session = await requireAdmin(request);
        if (!adminAuth) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });
        const business = await loadBusiness(params);
        if (!business) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        const body = await request.json().catch(() => ({}));
        const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
        const name = String(body.name || '').trim().slice(0, 80);
        if (!EMAIL.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });

        let user;
        let created = false;
        try {
            user = await adminAuth.getUserByEmail(email);
        } catch (e) {
            if (e.code !== 'auth/user-not-found') throw e;
            user = await adminAuth.createUser({ email, displayName: name || undefined, emailVerified: false });
            created = true;
        }

        const ref = adminDb.collection('Users').doc(user.uid);
        const existing = await ref.get();
        if (existing.exists) {
            await ref.update({
                tenant_ids: FieldValue.arrayUnion(business.id),
                ...(existing.data().email ? {} : { email }),
                ...(existing.data().name || !name ? {} : { name }),
            });
        } else {
            await ref.set({
                role: 'client',
                tenant_ids: [business.id],
                email,
                name,
                created_at: new Date().toISOString(),
                invited_by: session.uid,
            });
        }

        const resetLink = await adminAuth.generatePasswordResetLink(email);
        return NextResponse.json({
            uid: user.uid,
            created,
            is_admin: existing.exists && existing.data().role === 'admin',
            reset_link: resetLink,
            people: await people(business.id),
        });
    } catch (e) {
        if (e.isAuthError) return handleAuthError(e);
        console.error('POST /api/businesses/[bid]/owner error:', e.code || '', String(e?.message || e).slice(0, 300));
        return NextResponse.json({ error: 'Could not give access. Try again.' }, { status: 500 });
    }
}

export async function DELETE(request, { params }) {
    try {
        await requireAdmin(request);
        const business = await loadBusiness(params);
        if (!business) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        const body = await request.json().catch(() => ({}));
        const uid = String(body.uid || '');
        if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        const ref = adminDb.collection('Users').doc(uid);
        if ((await ref.get()).exists) await ref.update({ tenant_ids: FieldValue.arrayRemove(business.id) });
        return NextResponse.json({ people: await people(business.id) });
    } catch (e) {
        return handleAuthError(e);
    }
}

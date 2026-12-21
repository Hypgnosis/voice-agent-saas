// ═══════════════════════════════════════════════════════════════════════════
// NEW-BUSINESS QUESTIONNAIRE (public, by link)
//   GET  /api/start/:token   is this link still open? (language, prefill)
//   POST /api/start/:token   { answers, submission_id } -> creates the agent
// No sign-in: the unguessable token is the permission, and each link can
// create only as many businesses as the admin allowed. Resending the same
// submission_id returns the business already created instead of a second one.
// ═══════════════════════════════════════════════════════════════════════════
import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { sanitizeAnswers, missingAnswers } from '@/lib/onboarding/answers';
import { INVITES, SUBMISSION_RE, TOKEN_RE, inviteState, prepareBusiness } from '@/lib/onboarding/create';

export const dynamic = 'force-dynamic';

const MESSAGES = {
    en: { used: 'This questionnaire link has already been used.', expired: 'This questionnaire link has expired.', revoked: 'This questionnaire link was turned off.', not_found: 'This questionnaire link is not valid.' },
    es: { used: 'Este enlace del cuestionario ya se usó.', expired: 'Este enlace del cuestionario ya venció.', revoked: 'Este enlace del cuestionario se desactivó.', not_found: 'Este enlace del cuestionario no es válido.' },
};

class Refused extends Error {
    constructor(state) { super(state); this.state = state; }
}

export async function GET(request, { params }) {
    const { token } = await params;
    if (!adminDb) return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
    const { success } = await checkRateLimit(`start:${getClientIp(request)}`);
    if (!success) return NextResponse.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });
    if (!TOKEN_RE.test(token || '')) return NextResponse.json({ state: 'not_found', lang: 'en' });

    const snap = await adminDb.collection(INVITES).doc(token).get();
    const data = snap.exists ? snap.data() : null;
    return NextResponse.json({
        state: inviteState(data),
        lang: data?.lang === 'es' ? 'es' : 'en',
        prefill: { business_name: data?.prefill_name || '' },
    });
}

export async function POST(request, { params }) {
    const { token } = await params;
    if (!adminDb) return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
    const { success } = await checkRateLimit(`start:${getClientIp(request)}`);
    if (!success) return NextResponse.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });
    if (!TOKEN_RE.test(token || '')) return NextResponse.json({ error: MESSAGES.en.not_found, state: 'not_found' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const answers = sanitizeAnswers(body.answers);
    const lang = answers.lang;
    const submissionId = String(body.submission_id || '');
    if (!SUBMISSION_RE.test(submissionId)) return NextResponse.json({ error: 'Missing submission id.' }, { status: 400 });
    const missing = missingAnswers(answers);
    if (missing) return NextResponse.json({ error: missing }, { status: 400 });

    try {
        const inviteRef = adminDb.collection(INVITES).doc(token);
        const first = await inviteRef.get();
        if (!first.exists) throw new Refused('not_found');
        const earlier = first.data().submissions?.[submissionId];
        if (earlier) return NextResponse.json({ ...publicResult(earlier), repeated: true });
        if (inviteState(first.data()) !== 'open') throw new Refused(inviteState(first.data()));

        const prepared = await prepareBusiness(answers, {
            ownerUid: first.data().created_by,
            source: 'questionnaire',
            inviteToken: token,
            submissionId,
        });

        // The link's use count and the new business are written together, so a
        // single-use link can't create two businesses from two quick submits.
        const outcome = await adminDb.runTransaction(async (tx) => {
            const snap = await tx.get(inviteRef);
            const data = snap.data();
            const seen = data.submissions?.[submissionId];
            if (seen) return seen;
            const state = inviteState(data);
            if (state !== 'open') throw new Refused(state);
            const r = prepared.result;
            const record = {
                ...r,
                owner_name: answers.owner.name,
                owner_email: answers.owner.email,
                owner_phone: answers.owner.phone,
                at: new Date().toISOString(),
            };
            tx.set(prepared.ref, prepared.business);
            tx.set(prepared.siteRef, prepared.site);
            tx.update(inviteRef, {
                uses: FieldValue.increment(1),
                business_ids: FieldValue.arrayUnion(r.business_id),
                [`submissions.${submissionId}`]: record,
                last_submitted_at: record.at,
            });
            return record;
        });
        return NextResponse.json(publicResult(outcome), { status: 201 });
    } catch (e) {
        if (e instanceof Refused) {
            return NextResponse.json({ error: MESSAGES[lang][e.state] || MESSAGES[lang].not_found, state: e.state }, { status: e.state === 'not_found' ? 404 : 410 });
        }
        console.error('POST /api/start error:', String(e?.message || e).slice(0, 300));
        return NextResponse.json({ error: lang === 'es' ? 'No se pudo guardar. Intente de nuevo en un momento.' : 'Could not save your answers. Try again in a moment.' }, { status: 500 });
    }
}

function publicResult(r) {
    return { business_id: r.business_id, slug: r.slug, key: r.key, agent_name: r.agent_name || '', lang: r.lang, name: r.name };
}

// ═══════════════════════════════════════════════════════════════════════════
// ELEVENLABS POST-CALL WEBHOOK — saves each finished phone call into
// call_logs (one row per turn, channel "phone"), so it shows up in the
// dashboard's Conversations tab, and keeps a phone_calls record with the
// duration and summary (for usage and minute allowances).
// Signed with HMAC (ELEVENLABS_WEBHOOK_SECRET); unsigned requests are refused.
// Retries resend the same payload, so writes are keyed by conversation id.
// ═══════════════════════════════════════════════════════════════════════════
import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyWebhookSignature } from '@/lib/phone/elevenlabs';

export const dynamic = 'force-dynamic';

export async function POST(request) {
    const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
    if (!secret) return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 503 });
    const raw = await request.text();
    if (!verifyWebhookSignature(raw, request.headers.get('elevenlabs-signature'), secret)) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }
    if (!adminDb) return NextResponse.json({ error: 'Firebase not configured' }, { status: 503 });

    let event;
    try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Bad JSON' }, { status: 400 }); }
    if (event.type !== 'post_call_transcription') return NextResponse.json({ ok: true, ignored: event.type });

    const d = event.data || {};
    if (!d.agent_id || !d.conversation_id) return NextResponse.json({ ok: true, ignored: 'missing ids' });

    const snap = await adminDb.collection('businesses').where('phone_agent.agent_id', '==', d.agent_id).limit(1).get();
    if (snap.empty) return NextResponse.json({ ok: true, ignored: 'unknown agent' });
    const biz = snap.docs[0];
    const business = biz.data();

    const meta = d.metadata || {};
    const vars = d.conversation_initiation_client_data?.dynamic_variables || {};
    const callerPhone = String(meta.phone_call?.external_number || vars.system__caller_id || '').replace(/^\+/, '');
    const startMs = (meta.start_time_unix_secs || event.event_timestamp || Math.floor(Date.now() / 1000)) * 1000;
    const failed = d.analysis?.call_successful === 'failure';
    const summary = d.analysis?.transcript_summary || '';

    const batch = adminDb.batch();
    (d.transcript || []).forEach((turn, i) => {
        const text = String(turn.message || '').trim();
        if (!text) return;
        const ref = adminDb.collection('call_logs').doc(`el_${d.conversation_id}_${i}`);
        batch.set(ref, {
            id: ref.id,
            business_id: biz.id,
            business_slug: business.slug || '',
            channel: 'phone',
            conversation_id: d.conversation_id,
            caller_phone: callerPhone,
            caller_text: turn.role === 'user' ? text : '',
            agent_text: turn.role === 'agent' ? text : '',
            escalated: failed,
            timestamp: new Date(startMs + Math.round((turn.time_in_call_secs || 0) * 1000)).toISOString(),
        });
    });
    batch.set(adminDb.collection('phone_calls').doc(d.conversation_id), {
        business_id: biz.id,
        agent_id: d.agent_id,
        caller_phone: callerPhone,
        started_at: new Date(startMs).toISOString(),
        duration_secs: meta.call_duration_secs || 0,
        status: d.status || '',
        outcome: d.analysis?.call_successful || 'unknown',
        summary,
        cost_credits: meta.cost ?? null,
        received_at: new Date().toISOString(),
    });
    await batch.commit();
    return NextResponse.json({ ok: true });
}

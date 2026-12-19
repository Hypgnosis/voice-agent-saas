// ═══════════════════════════════════════════════════════════════════════════
// PHONE LINE (ElevenLabs) for one business.
//   GET                                     status for the dashboard
//   POST { action: 'sync' }                 create / update the phone agent
//   POST { action: 'connect_twilio', ... }  bring a Twilio number in (admins)
// ═══════════════════════════════════════════════════════════════════════════
import { NextResponse } from 'next/server';
import { handleAuthError } from '@/lib/auth/verifySession';
import { adminDb } from '@/lib/firebase/admin';
import { requireSiteAccess } from '@/lib/sites/store';
import { canBook, connectTwilioNumber, phoneConfigured, syncPhoneAgent } from '@/lib/phone/elevenlabs';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

function status(business) {
    const p = business.phone_agent || {};
    return {
        configured: phoneConfigured(),
        webhook_ready: Boolean(process.env.ELEVENLABS_WEBHOOK_SECRET),
        agent_id: p.agent_id || '',
        synced_at: p.synced_at || '',
        last_error: p.last_error || '',
        phone_number: p.phone_number || '',
        connected_at: p.connected_at || '',
        can_book: canBook(business),
    };
}

export async function GET(request, { params }) {
    try {
        const { bid } = await params;
        const { business } = await requireSiteAccess(request, bid);
        return NextResponse.json(status(business));
    } catch (e) {
        return handleAuthError(e);
    }
}

export async function POST(request, { params }) {
    let session;
    let business;
    try {
        const { bid } = await params;
        ({ session, business } = await requireSiteAccess(request, bid));
    } catch (e) {
        return handleAuthError(e);
    }
    const ref = adminDb.collection('businesses').doc(business.id);
    const body = await request.json().catch(() => ({}));

    try {
        if (body.action === 'sync') {
            const phone_agent = await syncPhoneAgent(business);
            await ref.update({ phone_agent });
            return NextResponse.json({ ok: true, ...status({ ...business, phone_agent }) });
        }

        if (body.action === 'connect_twilio') {
            if (session.role !== 'admin') return NextResponse.json({ ok: false, error: 'Only administrators can connect phone numbers.' }, { status: 403 });
            const phoneNumber = String(body.phone_number || '').replace(/[^\d+]/g, '');
            const sid = String(body.sid || '').trim();
            const token = String(body.token || '').trim();
            if (!/^\+\d{8,15}$/.test(phoneNumber)) return NextResponse.json({ ok: false, error: 'Enter the number in international format, like +529991234567.' }, { status: 400 });
            if (!/^(AC|SK)[0-9a-fA-F]{32}$/.test(sid) || token.length < 16) return NextResponse.json({ ok: false, error: 'Enter the Twilio Account SID (AC…) and Auth Token.' }, { status: 400 });
            let current = business;
            if (!business.phone_agent?.agent_id) {
                current = { ...business, phone_agent: await syncPhoneAgent(business) };
            }
            const line = await connectTwilioNumber(current, { phoneNumber, sid, token });
            const phone_agent = { ...current.phone_agent, ...line };
            await ref.update({ phone_agent });
            return NextResponse.json({ ok: true, ...status({ ...business, phone_agent }) });
        }

        return NextResponse.json({ ok: false, error: 'Unknown action' }, { status: 400 });
    } catch (e) {
        console.error('phone line error', business.id, e.status, e.message, e.detail ? JSON.stringify(e.detail).slice(0, 400) : '');
        await ref.update({ 'phone_agent.last_error': String(e.message || 'Unknown error').slice(0, 300) }).catch(() => {});
        return NextResponse.json({ ok: false, error: e.message || 'ElevenLabs request failed' }, { status: e.status && e.status < 500 ? e.status : 502 });
    }
}

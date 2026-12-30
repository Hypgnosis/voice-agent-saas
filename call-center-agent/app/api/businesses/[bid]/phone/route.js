// ═══════════════════════════════════════════════════════════════════════════
// PHONE LINE (ElevenLabs) for one business.
//   GET                                     status for the dashboard
//   POST { action: 'sync' }                 create / update the phone agent
//   POST { action: 'connect_twilio', ... }  bring a Twilio number in (admins)
//   POST { action: 'telnyx_search', country, area_code, city }    (admins)
//   POST { action: 'telnyx_buy', phone_number, country }  buy + connect (admins)
//   POST { action: 'telnyx_attach', phone_number }  a number already in Telnyx
//   POST { action: 'telnyx_check' }  finish a purchase that was waiting
// ═══════════════════════════════════════════════════════════════════════════
import { NextResponse } from 'next/server';
import { handleAuthError } from '@/lib/auth/verifySession';
import { adminDb } from '@/lib/firebase/admin';
import { requireSiteAccess } from '@/lib/sites/store';
import { canBook, connectSipNumber, connectTwilioNumber, phoneConfigured, syncPhoneAgent } from '@/lib/phone/elevenlabs';
import { COUNTRIES, attachExistingNumber, balance, buyNumber, searchNumbers, telnyxConfigured, tx } from '@/lib/phone/telnyx';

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
        provider: p.provider || (p.phone_number ? 'twilio' : ''),
        connected_at: p.connected_at || '',
        pending_number: p.pending_number || null,
        can_book: canBook(business),
        telnyx: telnyxConfigured(),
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

        if (String(body.action || '').startsWith('telnyx_')) {
            if (session.role !== 'admin') return NextResponse.json({ ok: false, error: 'Only administrators can manage phone numbers.' }, { status: 403 });
            const E164 = /^\+\d{8,15}$/;

            if (body.action === 'telnyx_search') {
                const country = COUNTRIES.includes(body.country) ? body.country : 'US';
                const areaCode = String(body.area_code || '').replace(/\D/g, '').slice(0, 4);
                const city = String(body.city || '').trim().slice(0, 60);
                const [numbers, money] = await Promise.all([
                    searchNumbers({ country, areaCode, city }),
                    balance().catch(() => null),
                ]);
                return NextResponse.json({ ok: true, numbers, balance: money });
            }

            // Buying and attaching need the phone agent to exist first.
            let current = business;
            if (!business.phone_agent?.agent_id) current = { ...business, phone_agent: await syncPhoneAgent(business) };
            const finish = async (phoneNumber, extra = {}) => {
                const line = await connectSipNumber(current, { phoneNumber, label: `${business.name} · Reysponde` });
                const phone_agent = { ...current.phone_agent, ...line, ...extra, pending_number: null, last_error: '' };
                await ref.update({ phone_agent });
                return NextResponse.json({ ok: true, ...status({ ...business, phone_agent }) });
            };

            if (body.action === 'telnyx_buy') {
                const phoneNumber = String(body.phone_number || '').trim();
                if (!E164.test(phoneNumber)) return NextResponse.json({ ok: false, error: 'Pick a number from the search.' }, { status: 400 });
                const country = COUNTRIES.includes(body.country) ? body.country : 'US';
                const order = await buyNumber(adminDb, phoneNumber, {
                    country,
                    areaCode: String(body.area_code || '').replace(/\D/g, '').slice(0, 4),
                    city: String(body.city || '').trim().slice(0, 60),
                    reference: business.slug || business.id,
                });
                if (order.status === 'success') return finish(phoneNumber, { telnyx_order_id: order.order_id, monthly_cost: order.monthly_cost });
                if (order.status === 'failure') return NextResponse.json({ ok: false, error: 'Telnyx could not complete that purchase. Try another number.' }, { status: 502 });
                // Waiting on Telnyx (usually documents for some countries): save and check later.
                const phone_agent = { ...current.phone_agent, pending_number: { phone_number: phoneNumber, order_id: order.order_id, requirements_met: order.requirements_met, at: new Date().toISOString() } };
                await ref.update({ phone_agent });
                return NextResponse.json({ ok: true, ...status({ ...business, phone_agent }) });
            }

            if (body.action === 'telnyx_check') {
                const pending = current.phone_agent?.pending_number;
                if (!pending?.order_id) return NextResponse.json({ ok: false, error: 'No purchase is waiting.' }, { status: 400 });
                const { data } = await tx(`/number_orders/${pending.order_id}`);
                if (data.status === 'success') return finish(pending.phone_number, { telnyx_order_id: pending.order_id });
                if (data.status === 'pending') return NextResponse.json({ ok: true, ...status(current), waiting: true });
                const phone_agent = { ...current.phone_agent, pending_number: null };
                await ref.update({ phone_agent });
                return NextResponse.json({ ok: false, error: `Telnyx ${data.status === 'failure' ? 'could not complete' : 'cancelled'} the purchase. Try another number.` }, { status: 409 });
            }

            if (body.action === 'telnyx_attach') {
                const phoneNumber = String(body.phone_number || '').replace(/[^\d+]/g, '');
                if (!E164.test(phoneNumber)) return NextResponse.json({ ok: false, error: 'Enter the number in international format, like +529991234567.' }, { status: 400 });
                await attachExistingNumber(adminDb, phoneNumber);
                return finish(phoneNumber);
            }
        }

        return NextResponse.json({ ok: false, error: 'Unknown action' }, { status: 400 });
    } catch (e) {
        console.error('phone line error', business.id, e.status, e.message, e.detail ? JSON.stringify(e.detail).slice(0, 400) : '');
        await ref.update({ 'phone_agent.last_error': String(e.message || 'Unknown error').slice(0, 300) }).catch(() => {});
        return NextResponse.json({ ok: false, error: e.message || 'Phone line request failed' }, { status: e.status && e.status < 500 ? e.status : 502 });
    }
}

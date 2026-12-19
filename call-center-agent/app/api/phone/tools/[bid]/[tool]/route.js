// ═══════════════════════════════════════════════════════════════════════════
// PHONE AGENT TOOLS — called by ElevenLabs during a live phone call.
//   POST /api/phone/tools/:bid/availability  { date }
//   POST /api/phone/tools/:bid/book          { date, time, name, reason, caller_phone }
// Authenticated by a per-business key header derived on our side (see
// lib/phone/elevenlabs.js). Uses Cal.com API v2 (lib/calendar/calcom.js);
// the caller's number is attached to the booking so the team can call back.
// ═══════════════════════════════════════════════════════════════════════════
import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { createBooking, getOpenSlots } from '@/lib/calendar/calcom';
import { primaryLanguage } from '@/lib/agent/prompt';
import { checkToolKey } from '@/lib/phone/elevenlabs';

export const dynamic = 'force-dynamic';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export async function POST(request, { params }) {
    const { bid, tool } = await params;
    if (!checkToolKey(bid, request.headers.get('x-reysponde-tool-key'))) {
        return NextResponse.json({ status: 'error', message: 'Not authorized' }, { status: 401 });
    }
    if (!adminDb) return NextResponse.json({ status: 'error', message: 'Service unavailable' }, { status: 503 });

    const snap = await adminDb.collection('businesses').doc(bid).get();
    if (!snap.exists || snap.data().active === false) {
        return NextResponse.json({ status: 'error', message: 'This business is not available.' }, { status: 404 });
    }
    const business = { id: snap.id, ...snap.data() };
    const body = await request.json().catch(() => ({}));
    const timezone = business.timezone || 'America/Merida';
    const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    try {
        if (tool === 'availability') {
            if (!DATE.test(String(body.date || ''))) {
                return NextResponse.json({ status: 'error', message: 'Give the date as YYYY-MM-DD.' });
            }
            const open = await getOpenSlots(business, body.date);
            return NextResponse.json(open.length
                ? { status: 'success', date: body.date, timezone, open_times: open }
                : { status: 'success', date: body.date, timezone, open_times: [], message: 'No open times that day.' });
        }

        if (tool === 'book') {
            const date = String(body.date || '');
            const time = String(body.time || '');
            const name = String(body.name || '').slice(0, 120).trim();
            if (!DATE.test(date) || !TIME.test(time) || !name) {
                return NextResponse.json({ status: 'error', message: 'A date (YYYY-MM-DD), a 24-hour time (HH:MM) and the caller name are needed.' });
            }
            const start = time.padStart(5, '0');
            const email = EMAIL.test(String(body.email || '')) ? String(body.email) : '';
            const booking = await createBooking(business, {
                date,
                time: start,
                name,
                phone: String(body.caller_phone || '').slice(0, 40),
                email,
                reason: String(body.reason || '').slice(0, 300),
                language: primaryLanguage(business).startsWith('es') ? 'es' : 'en',
            });
            return NextResponse.json({ status: 'success', message: `Booked ${date} at ${start} for ${name}.`, booking_uid: booking.uid || null });
        }

        return NextResponse.json({ status: 'error', message: `Unknown tool: ${tool}` }, { status: 404 });
    } catch (e) {
        console.error('phone tool error', tool, bid, e.status || '', e.message);
        if (e.status === 400 && /not connected/i.test(e.message)) return NextResponse.json({ status: 'error', message: 'Online booking is not connected. Take a message and say the team will call back.' });
        if (tool === 'book' && /slot|available|busy|conflict/i.test(e.message)) return NextResponse.json({ status: 'error', message: 'That time is no longer open. Offer another time.' });
        return NextResponse.json({ status: 'error', message: tool === 'book' ? 'The booking did not go through. Tell the caller the team will call back to confirm.' : 'The calendar could not be checked right now.' });
    }
}

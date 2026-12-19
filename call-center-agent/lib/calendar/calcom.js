// ═══════════════════════════════════════════════════════════════════════════
// CAL.COM API v2 — open slots and bookings. (Cal.com shut down API v1, which
// now answers "410 Gone"; lib/tools/calendarFunctions.js still calls v1.)
//   slots     GET  /v2/slots     cal-api-version 2024-09-04
//   bookings  POST /v2/bookings  cal-api-version 2026-02-25
// Auth: Authorization: Bearer <cal_live_... key>, decrypted from the vault.
// ═══════════════════════════════════════════════════════════════════════════
import { decrypt, isEncrypted } from '@/lib/crypto/vault';

const BASE = 'https://api.cal.com/v2';

export class CalError extends Error {
    constructor(message, status) { super(message); this.status = status; }
}

export function calendarCredentials(business = {}) {
    let apiKey = business.integrations?.calendar_api_key || '';
    if (apiKey && isEncrypted(apiKey)) {
        try {
            apiKey = decrypt(apiKey);
        } catch {
            console.error(`Cal.com key for ${business.id || business.slug} can't be decrypted with the current vault key`);
            apiKey = ''; // treated as "calendar not connected"
        }
    }
    const eventTypeId = Number(business.integrations?.event_type_id) || 0;
    return { apiKey, eventTypeId, timeZone: business.timezone || 'America/Merida' };
}

async function cal(path, { method = 'GET', version, apiKey, body } = {}) {
    const res = await fetch(`${BASE}${path}`, {
        method,
        headers: { Authorization: `Bearer ${apiKey}`, 'cal-api-version': version, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status === 'error') {
        const msg = data?.error?.message || data?.message || `Cal.com request failed (${res.status})`;
        throw new CalError(typeof msg === 'string' ? msg : JSON.stringify(msg), res.status);
    }
    return data;
}

// Offset (ms) of a time zone from UTC at a given instant.
function tzOffsetMs(instant, timeZone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(instant).map((p) => [p.type, p.value]));
    const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    return asUtc - instant.getTime();
}

// "2026-12-22" + "10:30" in America/Merida -> UTC ISO string.
export function localToUtcIso(date, time, timeZone) {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    const guess = Date.UTC(y, m - 1, d, hh, mm);
    let utc = guess - tzOffsetMs(new Date(guess), timeZone);
    utc = guess - tzOffsetMs(new Date(utc), timeZone); // settle DST edges
    return new Date(utc).toISOString();
}

// Open start times for one day, as local "HH:MM" strings.
export async function getOpenSlots(business, date) {
    const { apiKey, eventTypeId, timeZone } = calendarCredentials(business);
    if (!apiKey || !eventTypeId) throw new CalError('Calendar not connected', 400);
    const q = new URLSearchParams({ eventTypeId: String(eventTypeId), start: date, end: date, timeZone });
    const data = await cal(`/slots?${q}`, { version: '2024-09-04', apiKey });
    const list = data?.data?.[date] || [];
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone });
    return list.map((s) => fmt.format(new Date(typeof s === 'string' ? s : s.start)));
}

export async function createBooking(business, { date, time, name, phone, email, reason, language }) {
    const { apiKey, eventTypeId, timeZone } = calendarCredentials(business);
    if (!apiKey || !eventTypeId) throw new CalError('Calendar not connected', 400);
    const attendee = { name, timeZone, language: language === 'es' ? 'es' : 'en' };
    const digits = String(phone || '').replace(/[^\d+]/g, '');
    if (digits) attendee.phoneNumber = digits.startsWith('+') ? digits : `+${digits}`;
    if (email) attendee.email = email;
    const data = await cal('/bookings', {
        method: 'POST',
        version: '2026-02-25',
        apiKey,
        body: {
            start: localToUtcIso(date, time, timeZone),
            eventTypeId,
            attendee,
            metadata: { source: 'reysponde-phone', ...(reason ? { reason: String(reason).slice(0, 480) } : {}) },
        },
    });
    const b = data.data || {};
    return { id: b.id, uid: b.uid, status: b.status, start: b.start };
}

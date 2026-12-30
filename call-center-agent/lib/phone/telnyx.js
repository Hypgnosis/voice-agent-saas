// ═══════════════════════════════════════════════════════════════════════════
// TELNYX — phone numbers for the phone line, bought and managed from one
// Telnyx account (TELNYX_API_KEY), like the single ElevenLabs account.
//
// Every number points at ONE "FQDN connection" that sends calls to
// ElevenLabs over SIP (sip.rtc.elevenlabs.io:5060, TCP, +E.164 destination,
// per ElevenLabs' Telnyx guide). The connection is created on first use and
// its ids are kept in Firestore system/telnyx. Each number is then imported
// into ElevenLabs as a "sip_trunk" number pointing at the business's agent.
// ═══════════════════════════════════════════════════════════════════════════

const API = 'https://api.telnyx.com/v2';
const ELEVENLABS_SIP = 'sip.rtc.elevenlabs.io';
const STATE_DOC = { collection: 'system', doc: 'telnyx' };

// Guard against buying an expensive number by mistake (USD per month).
const MAX_MONTHLY = Number(process.env.TELNYX_MAX_MONTHLY_USD || 10);

export const telnyxConfigured = () => Boolean(process.env.TELNYX_API_KEY);

export class TelnyxError extends Error {
    constructor(message, status, detail) {
        super(message);
        this.status = status;
        this.detail = detail;
    }
}

function qs(params) {
    const parts = [];
    for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v === null || v === '') continue;
        for (const one of Array.isArray(v) ? v : [v]) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(one)}`);
    }
    return parts.length ? `?${parts.join('&')}` : '';
}

export async function tx(path, { method = 'GET', body, query } = {}) {
    const key = process.env.TELNYX_API_KEY;
    if (!key) throw new TelnyxError('Telnyx is not connected: add TELNYX_API_KEY to the environment.', 503);
    const res = await fetch(`${API}${path}${query ? qs(query) : ''}`, {
        method,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = data?.errors?.[0];
        const msg = err?.detail || err?.title || `Telnyx request failed (${res.status})`;
        throw new TelnyxError(res.status === 401 ? 'Telnyx rejected the API key. Check TELNYX_API_KEY.' : msg, res.status, data?.errors);
    }
    return data;
}

export async function balance() {
    const { data } = await tx('/balance');
    return { balance: Number(data.balance), available: Number(data.available_credit), currency: data.currency || 'USD' };
}

// The one connection every Telnyx number uses to reach ElevenLabs.
export async function ensureConnection(db) {
    const ref = db.collection(STATE_DOC.collection).doc(STATE_DOC.doc);
    const saved = (await ref.get()).data() || {};
    if (saved.connection_id) {
        try {
            await tx(`/fqdn_connections/${saved.connection_id}`);
            return saved.connection_id;
        } catch (e) {
            if (e.status !== 404) throw e; // deleted in the portal: make a new one
        }
    }
    const { data: conn } = await tx('/fqdn_connections', {
        method: 'POST',
        body: {
            connection_name: 'Reysponde to ElevenLabs',
            active: true,
            transport_protocol: 'TCP',
            inbound: {
                ani_number_format: '+E.164',
                dnis_number_format: '+e164',
                codecs: ['G722', 'G711U', 'G711A'],
            },
        },
    });
    const { data: fqdn } = await tx('/fqdns', {
        method: 'POST',
        body: { connection_id: conn.id, fqdn: ELEVENLABS_SIP, port: 5060, dns_record_type: 'a' },
    });
    await ref.set({ connection_id: conn.id, fqdn_id: fqdn.id, created_at: new Date().toISOString() }, { merge: true });
    return conn.id;
}

function regionOf(item) {
    const by = Object.fromEntries((item.region_information || []).map((r) => [r.region_type, r.region_name]));
    return [by.rate_center || by.location, by.state].filter(Boolean).join(', ');
}

// Raw search. Telnyx answered a 500 to the voice-feature filter combined with
// a Mexican area code (seen 2026-12-21), so that combination retries without it.
async function searchRaw({ country, areaCode, city, limit }) {
    const query = {
        'filter[country_code]': country,
        'filter[features]': 'voice',
        'filter[phone_number_type]': 'local',
        'filter[limit]': limit,
        'filter[national_destination_code]': areaCode || undefined,
        'filter[locality]': city || undefined,
    };
    try {
        return (await tx('/available_phone_numbers', { query })).data || [];
    } catch (e) {
        if (e.status !== 500) throw e;
        delete query['filter[features]'];
        return (await tx('/available_phone_numbers', { query })).data || [];
    }
}

// Numbers that can take calls, cheapest first.
export async function searchNumbers({ country = 'US', areaCode = '', city = '', limit = 8 } = {}) {
    const data = await searchRaw({ country, areaCode, city, limit: Math.min(Math.max(Number(limit) || 8, 1), 20) });
    return data
        .map((n) => ({
            phone_number: n.phone_number,
            region: regionOf(n),
            monthly_cost: Number(n.cost_information?.monthly_cost || 0),
            upfront_cost: Number(n.cost_information?.upfront_cost || 0),
            currency: n.cost_information?.currency || 'USD',
        }))
        .filter((n) => n.monthly_cost <= MAX_MONTHLY)
        .sort((a, b) => a.monthly_cost - b.monthly_cost);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Buys one number already attached to the ElevenLabs connection. Re-checks
// the price first (a number can only be ordered after a search shows it).
export const COUNTRIES = ['US', 'CA', 'MX'];

// Documents Telnyx needs for some countries (Mexico: ID or business
// registration, contact details, an address) are filled in once as a
// "requirement group" in the Telnyx portal; it's attached to every order.
async function requirementGroupFor(country) {
    try {
        const { data = [] } = await tx('/requirement_groups', { query: { 'filter[country_code]': country } });
        const usable = data.filter((g) => (g.country_code || country) === country
            && (g.phone_number_type || 'local') === 'local'
            && (g.action || 'ordering') === 'ordering'
            && !['declined', 'expired', 'no-longer-eligible'].includes(g.status));
        return (usable.find((g) => g.status === 'approved') || usable[0])?.id || '';
    } catch {
        return '';
    }
}

// The search the admin ran is repeated to confirm the number and its price
// (trial accounts can't search by digits, so the same criteria are used).
export async function buyNumber(db, phoneNumber, { country = 'US', areaCode = '', city = '', reference = '' } = {}) {
    const found = await searchRaw({ country, areaCode, city, limit: 100 }).catch(() => []);
    let offer = found.find((n) => n.phone_number === phoneNumber);
    if (!offer) {
        const digits = phoneNumber.replace(/^\+/, '');
        const byDigits = await tx('/available_phone_numbers', {
            query: { 'filter[phone_number][contains]': digits.slice(-7), 'filter[country_code]': country, 'filter[limit]': 50 },
        }).catch(() => ({ data: [] }));
        offer = (byDigits.data || []).find((n) => n.phone_number === phoneNumber);
    }
    if (!offer) throw new TelnyxError('That number is no longer available. Search again.', 409);
    const monthly = Number(offer.cost_information?.monthly_cost || 0);
    if (monthly > MAX_MONTHLY) throw new TelnyxError(`That number costs ${monthly} ${offer.cost_information?.currency || 'USD'} a month, above the ${MAX_MONTHLY} limit (TELNYX_MAX_MONTHLY_USD).`, 400);

    const connectionId = await ensureConnection(db);
    const groupId = await requirementGroupFor(country);
    const { data: order } = await tx('/number_orders', {
        method: 'POST',
        body: {
            phone_numbers: [{ phone_number: phoneNumber, ...(groupId ? { requirement_group_id: groupId } : {}) }],
            connection_id: connectionId,
            customer_reference: reference.slice(0, 60) || undefined,
        },
    });

    // Most orders finish within seconds; ones that need documents stay pending.
    let current = order;
    for (let i = 0; i < 8 && current.status === 'pending'; i += 1) {
        await sleep(1500);
        current = (await tx(`/number_orders/${order.id}`)).data;
    }
    const line = current.phone_numbers?.[0] || {};
    return {
        order_id: current.id,
        status: current.status,
        requirements_met: current.requirements_met !== false && line.requirements_met !== false,
        connection_id: connectionId,
        monthly_cost: monthly,
        currency: offer.cost_information?.currency || 'USD',
    };
}

// A number that's already in the Telnyx account: point it at ElevenLabs.
export async function attachExistingNumber(db, phoneNumber) {
    const { data = [] } = await tx('/phone_numbers', { query: { 'filter[phone_number]': phoneNumber, 'page[size]': 5 } });
    const mine = data.find((n) => n.phone_number === phoneNumber);
    if (!mine) throw new TelnyxError(`${phoneNumber} isn't in this Telnyx account.`, 404);
    const connectionId = await ensureConnection(db);
    if (mine.connection_id !== connectionId) {
        await tx(`/phone_numbers/${mine.id}`, { method: 'PATCH', body: { connection_id: connectionId } });
    }
    return { connection_id: connectionId, previous_connection: mine.connection_name || '' };
}

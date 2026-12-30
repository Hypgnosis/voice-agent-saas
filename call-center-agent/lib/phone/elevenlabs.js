// ═══════════════════════════════════════════════════════════════════════════
// PHONE LINE — ElevenLabs Agents. One ElevenLabs account (ELEVENLABS_API_KEY)
// serves every client, like the single Meta token does for WhatsApp. Each
// business gets its own ElevenLabs agent, built from the same prompt as the
// website agent, plus two webhook tools that book through our Cal.com code.
// Saved on the business as `phone_agent` (no secrets in it).
// ═══════════════════════════════════════════════════════════════════════════
import crypto from 'node:crypto';
import { buildAgentPrompt, primaryLanguage } from '@/lib/agent/prompt';
import { calendarCredentials } from '@/lib/calendar/calcom';

const API = 'https://api.elevenlabs.io/v1';
// Stock voices (never clones of real people). Spanish-first businesses get a
// warm Latin American voice; English-first get Sarah. Both speak both languages
// with the multilingual model. Override per business via phone_agent.voice_id.
const VOICES = { es: process.env.ELEVENLABS_VOICE_ES || 'vYui54mlc1I9tFZBBz4i', en: process.env.ELEVENLABS_VOICE_EN || 'EXAVITQu4vr4xnSDxMaL' };
export const defaultVoice = (lang) => VOICES[lang === 'es' ? 'es' : 'en'];
const LLM = process.env.ELEVENLABS_LLM || 'gemini-3.5-flash';
// ElevenLabs requires English-first agents to use flash v2 and switches to the
// multilingual engine itself when the caller changes language.
const ttsModel = (lang) => (lang === 'en' ? 'eleven_flash_v2' : 'eleven_flash_v2_5');

export const phoneConfigured = () => Boolean(process.env.ELEVENLABS_API_KEY);

// Where ElevenLabs reaches us. Netlify sets URL at runtime; override with PUBLIC_BASE_URL.
export function publicBaseUrl() {
    return (process.env.PUBLIC_BASE_URL || process.env.URL || 'https://sovereign-agent.netlify.app').replace(/\/$/, '');
}

export class ElevenLabsError extends Error {
    constructor(message, status, detail) {
        super(message);
        this.status = status;
        this.detail = detail;
    }
}

export async function el(path, { method = 'GET', body } = {}) {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) throw new ElevenLabsError('ElevenLabs is not connected: add ELEVENLABS_API_KEY to the environment.', 503);
    const res = await fetch(`${API}${path}`, {
        method,
        headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    if (!res.ok) {
        const msg = data?.detail?.message || data?.detail?.[0]?.msg || (typeof data?.detail === 'string' ? data.detail : '') || `ElevenLabs request failed (${res.status})`;
        throw new ElevenLabsError(msg, res.status, data?.detail);
    }
    return data;
}

// Per-business key for the tool webhooks: derived, never stored, so nothing
// secret sits on the business document. ElevenLabs sends it as a header.
export function toolKey(bid) {
    const secret = process.env.VOICE_TOOLS_SECRET || process.env.VAULT_ENCRYPTION_KEY;
    if (!secret) throw new Error('Set VOICE_TOOLS_SECRET (or VAULT_ENCRYPTION_KEY) to sign phone tool requests.');
    return crypto.createHmac('sha256', secret).update(`phone-tools:${bid}`).digest('hex');
}
export function checkToolKey(bid, given) {
    if (!given) return false;
    const want = Buffer.from(toolKey(bid));
    const got = Buffer.from(String(given));
    return want.length === got.length && crypto.timingSafeEqual(want, got);
}

export function canBook(business) {
    const { apiKey, eventTypeId } = calendarCredentials(business || {});
    return Boolean(apiKey && eventTypeId);
}

function toolConfigs(bid) {
    const base = `${publicBaseUrl()}/api/phone/tools/${bid}`;
    const headers = { 'x-reysponde-tool-key': toolKey(bid) };
    return {
        availability: {
            type: 'webhook',
            name: 'check_availability',
            description: 'Look up open appointment times in the business calendar for one date. Use before offering times.',
            response_timeout_secs: 20,
            api_schema: {
                url: `${base}/availability`,
                method: 'POST',
                request_headers: headers,
                request_body_schema: {
                    type: 'object',
                    required: ['date'],
                    properties: { date: { type: 'string', description: 'The date to check, as YYYY-MM-DD.' } },
                },
            },
        },
        book: {
            type: 'webhook',
            name: 'book_appointment',
            description: 'Book an appointment after the caller has confirmed the day, time, their name and the reason.',
            response_timeout_secs: 25,
            api_schema: {
                url: `${base}/book`,
                method: 'POST',
                request_headers: headers,
                request_body_schema: {
                    type: 'object',
                    required: ['date', 'time', 'name'],
                    properties: {
                        date: { type: 'string', description: 'Appointment date, YYYY-MM-DD.' },
                        time: { type: 'string', description: 'Start time in 24-hour HH:MM, in the business timezone.' },
                        name: { type: 'string', description: "The caller's full name." },
                        reason: { type: 'string', description: 'Short reason for the visit or the service requested.' },
                        email: { type: 'string', description: "The caller's email, only if they offered it. Leave empty otherwise." },
                        caller_phone: { type: 'string', dynamic_variable: 'system__caller_id' },
                        conversation_id: { type: 'string', dynamic_variable: 'system__conversation_id' },
                    },
                },
            },
        },
    };
}

function agentConfig(business, toolIds) {
    const lang = primaryLanguage(business).startsWith('es') ? 'es' : 'en';
    const other = lang === 'es' ? 'en' : 'es';
    const bookable = canBook(business);
    return {
        name: `${business.name} · Reysponde phone`,
        tags: ['reysponde', business.slug || business.id].filter(Boolean),
        conversation_config: {
            agent: {
                first_message: business.greeting || (lang === 'es' ? `Gracias por llamar a ${business.name}. ¿En qué le puedo ayudar?` : `Thanks for calling ${business.name}. How can I help?`),
                language: lang,
                prompt: {
                    prompt: buildAgentPrompt(business, { channel: 'phone', canBook: bookable }),
                    llm: LLM,
                    timezone: business.timezone || 'America/Merida',
                    tool_ids: bookable ? toolIds : [],
                    built_in_tools: {
                        end_call: { type: 'system', name: 'end_call', description: '', params: { system_tool_type: 'end_call' } },
                        language_detection: { type: 'system', name: 'language_detection', description: '', params: { system_tool_type: 'language_detection', only_at_conversation_start: false } },
                    },
                },
            },
            language_presets: { [other]: { overrides: {} } },
            tts: { model_id: ttsModel(lang), voice_id: business.phone_agent?.voice_id || defaultVoice(lang) },
        },
        // Transcripts of finished calls go to /api/webhook/elevenlabs. Set per
        // agent so other agents in the ElevenLabs workspace aren't affected.
        ...(process.env.ELEVENLABS_WEBHOOK_ID ? {
            platform_settings: { workspace_overrides: { webhooks: { post_call_webhook_id: process.env.ELEVENLABS_WEBHOOK_ID, events: ['transcript'] } } },
        } : {}),
    };
}

// Creates or updates the business's phone agent (and its tools). Returns the
// new `phone_agent` object to save on the business.
export async function syncPhoneAgent(business) {
    const bid = business.id;
    const prev = business.phone_agent || {};
    const tools = toolConfigs(bid);
    const toolIds = { ...(prev.tool_ids || {}) };
    for (const [key, cfg] of Object.entries(tools)) {
        if (toolIds[key]) {
            try {
                await el(`/convai/tools/${toolIds[key]}`, { method: 'PATCH', body: { tool_config: cfg } });
                continue;
            } catch (e) {
                if (e.status !== 404) throw e; // deleted on ElevenLabs' side: recreate below
            }
        }
        const created = await el('/convai/tools', { method: 'POST', body: { tool_config: cfg } });
        toolIds[key] = created.id;
    }
    const config = agentConfig(business, [toolIds.availability, toolIds.book]);
    let agentId = prev.agent_id;
    if (agentId) {
        try {
            await el(`/convai/agents/${agentId}`, { method: 'PATCH', body: config });
        } catch (e) {
            if (e.status !== 404) throw e;
            agentId = null;
        }
    }
    if (!agentId) agentId = (await el('/convai/agents/create', { method: 'POST', body: config })).agent_id;
    return {
        ...prev,
        agent_id: agentId,
        tool_ids: toolIds,
        voice_in_use: config.conversation_config.tts.voice_id,
        can_book: canBook(business),
        synced_at: new Date().toISOString(),
        last_error: '',
    };
}

// Brings a Twilio number into ElevenLabs and points it at the business's agent.
// The Twilio credentials go straight to ElevenLabs and are not stored here.
export async function connectTwilioNumber(business, { phoneNumber, sid, token, label }) {
    const agentId = business.phone_agent?.agent_id;
    if (!agentId) throw new ElevenLabsError('Create the phone agent first.', 400);
    const res = await el('/convai/phone-numbers', {
        method: 'POST',
        body: { provider: 'twilio', phone_number: phoneNumber, label: label || business.name, sid, token, agent_id: agentId },
    });
    return { phone_number: phoneNumber, phone_number_id: res.phone_number_id, connected_at: new Date().toISOString() };
}

// Brings a SIP-trunk number (Telnyx) into ElevenLabs and points it at the
// business's agent. Calls arrive from the carrier at sip.rtc.elevenlabs.io;
// ElevenLabs matches them to this number by the +E.164 destination.
// If the number is already in ElevenLabs, it's re-pointed instead.
export async function connectSipNumber(business, { phoneNumber, label, provider = 'telnyx' }) {
    const agentId = business.phone_agent?.agent_id;
    if (!agentId) throw new ElevenLabsError('Create the phone agent first.', 400);
    const existing = (await el('/convai/phone-numbers').catch(() => []))
        .find?.((n) => n.phone_number === phoneNumber);
    let id = existing?.phone_number_id;
    if (id) {
        await el(`/convai/phone-numbers/${id}`, { method: 'PATCH', body: { agent_id: agentId } });
    } else {
        const res = await el('/convai/phone-numbers', {
            method: 'POST',
            body: {
                provider: 'sip_trunk',
                phone_number: phoneNumber,
                label: label || business.name,
                agent_id: agentId,
                inbound_trunk_config: { media_encryption: 'allowed' },
            },
        });
        id = res.phone_number_id;
    }
    return { phone_number: phoneNumber, phone_number_id: id, provider, connected_at: new Date().toISOString() };
}

// Post-call webhook signature: "t=<unix>,v0=<hex hmac-sha256 of `${t}.${rawBody}`>",
// rejected when older than 30 minutes (matches ElevenLabs' own SDK).
export function verifyWebhookSignature(rawBody, header, secret) {
    if (!header || !secret) return false;
    const parts = Object.fromEntries(String(header).split(',').map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()]; }));
    const t = Number(parts.t);
    if (!t || !parts.v0) return false;
    if (t * 1000 < Date.now() - 30 * 60 * 1000) return false;
    const want = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
    const a = Buffer.from(want);
    const b = Buffer.from(parts.v0);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// After a business is saved: if it already has a phone agent, push the new
// prompt / greeting / booking setup to it. Never fails the save itself.
export async function resyncPhoneAgentIfLinked(ref) {
    try {
        const snap = await ref.get();
        const business = { id: snap.id, ...snap.data() };
        if (!business.phone_agent?.agent_id || !phoneConfigured()) return;
        const phone_agent = await syncPhoneAgent(business);
        await ref.update({ phone_agent });
    } catch (e) {
        console.error('phone agent resync failed', ref.id, e.message);
        await ref.update({ 'phone_agent.last_error': String(e.message || 'Resync failed').slice(0, 300) }).catch(() => {});
    }
}

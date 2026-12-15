// ═══════════════════════════════════════════════════════════════════════════
// WHATSAPP CLOUD API — direct Meta connection ("Option 1": numbers live in
// High ArchyTech's own Meta business account; no Tech Provider / app review)
// ═══════════════════════════════════════════════════════════════════════════

import { decrypt, isEncrypted } from '@/lib/crypto/vault';

// v18.0 expired on 2026-01-26. Override with META_GRAPH_VERSION when Meta
// retires this one (versions live about two years).
export const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v24.0';
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

export function resolveWhatsAppToken(business) {
    let token = business?.integrations?.whatsapp_access_token || '';
    if (token && isEncrypted(token)) {
        try {
            token = decrypt(token);
        } catch (e) {
            console.error('Failed to decrypt whatsapp_access_token for tenant, falling back to platform token:', e.message);
            token = '';
        }
    }
    return token || process.env.META_ACCESS_TOKEN || '';
}

// WhatsApp reports some Latin American mobiles with an extra digit that the
// send API may refuse: Mexico 52 1 XXXXXXXXXX and Argentina 54 9 XXXXXXXXXX.
// Returns the other form to retry with, or null.
export function alternateRecipient(to) {
    const n = String(to || '').replace(/\D/g, '');
    if (/^521\d{10}$/.test(n)) return `52${n.slice(3)}`;
    if (/^549\d{10}$/.test(n)) return `54${n.slice(3)}`;
    return null;
}

// Meta error codes that mean "this recipient number isn't accepted as written".
const RECIPIENT_ERRORS = new Set([131030, 131026, 100]);

async function graphPost(path, accessToken, body) {
    const res = await fetch(`${GRAPH}/${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
}

// Sends any Cloud API message payload ({ type, text | audio | ... }) and logs
// Meta's error instead of failing silently. Retries once with the alternate
// Mexico/Argentina number form when Meta rejects the recipient.
export async function sendWhatsApp(phoneNumberId, to, payload, accessToken) {
    if (!accessToken) {
        console.error('WhatsApp send skipped: no access token for this business.');
        return { ok: false };
    }
    const send = (recipient) => graphPost(`${phoneNumberId}/messages`, accessToken, { messaging_product: 'whatsapp', to: recipient, ...payload });
    let result = await send(to);
    const code = result.data?.error?.code;
    const alt = !result.ok && RECIPIENT_ERRORS.has(code) ? alternateRecipient(to) : null;
    if (alt) {
        console.warn(`WhatsApp rejected recipient ${to} (code ${code}); retrying as ${alt}.`);
        result = await send(alt);
    }
    if (!result.ok) {
        const err = result.data?.error || {};
        console.error(`WhatsApp send failed (${err.code ?? 'no code'}): ${err.message || 'unknown error'}${err.error_data?.details ? ` — ${err.error_data.details}` : ''}`);
    }
    return result;
}

export function sendWhatsAppText(phoneNumberId, to, text, accessToken) {
    return sendWhatsApp(phoneNumberId, to, { type: 'text', text: { body: String(text).slice(0, 4096) } }, accessToken);
}

// Uploads media straight to WhatsApp (no Firebase Storage needed) and returns
// its media id for use in a message.
export async function uploadWhatsAppMedia(phoneNumberId, buffer, mimeType, fileName, accessToken) {
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', mimeType);
    form.append('file', new Blob([buffer], { type: mimeType }), fileName);
    const res = await fetch(`${GRAPH}/${phoneNumberId}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.id) throw new Error(`Media upload failed: ${data?.error?.message || res.status}`);
    return data.id;
}

export async function downloadWhatsAppMedia(mediaId, accessToken) {
    if (!accessToken) throw new Error('No WhatsApp access token available for this tenant');
    const meta = await fetch(`${GRAPH}/${mediaId}`, { headers: { Authorization: `Bearer ${accessToken}` } }).then((r) => r.json());
    if (!meta?.url) throw new Error('Could not retrieve media URL from Meta.');
    const media = await fetch(meta.url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!media.ok) throw new Error(`Media download failed (${media.status}).`);
    return Buffer.from(await media.arrayBuffer());
}

// Reads the number's public details; used by the admin "Test connection".
export async function getPhoneNumberInfo(phoneNumberId, accessToken) {
    const fields = 'display_phone_number,verified_name,quality_rating,code_verification_status,name_status,messaging_limit_tier';
    const res = await fetch(`${GRAPH}/${encodeURIComponent(phoneNumberId)}?fields=${fields}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = data?.error || {};
        throw Object.assign(new Error(err.message || `Meta answered ${res.status}`), { code: err.code, subcode: err.error_subcode });
    }
    return data;
}

// wa.me link for a public "Message us on WhatsApp" button.
export function whatsappLink(displayNumber, text) {
    const digits = String(displayNumber || '').replace(/\D/g, '');
    if (!digits) return null;
    return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

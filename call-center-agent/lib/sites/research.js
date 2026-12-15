// ═══════════════════════════════════════════════════════════════════════════
// SITE RESEARCH — read a business's existing website, safely
// ═══════════════════════════════════════════════════════════════════════════
// The URL comes from a portal user, so this is a server-side fetch of an
// arbitrary address: guard against SSRF. Only http(s) on default ports, every
// hop (including redirects) must resolve to public IPs, bodies are capped,
// and only HTML/text is read. Known gap: DNS could change between our lookup
// and fetch's own lookup (rebinding); the short timeout and public-only
// check on every hop narrow it but don't close it.
// ═══════════════════════════════════════════════════════════════════════════

import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 3;
const MAX_TEXT = 14_000;
const EXTRA_PAGE_HINT = /(about|services|service|contact|team|treatments|nosotros|servicios|contacto|equipo|tratamientos|precios|pricing)/i;

export class ResearchError extends Error {}

function isPrivateIPv4(ip) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127) ||
        a >= 224;
}

function isPrivateIP(ip) {
    if (net.isIPv4(ip)) return isPrivateIPv4(ip);
    const v6 = ip.toLowerCase();
    if (v6 === '::1' || v6 === '::') return true;
    if (v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe8') || v6.startsWith('fe9') || v6.startsWith('fea') || v6.startsWith('feb')) return true;
    const mapped = v6.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIPv4(mapped[1]);
    return false;
}

export function normalizeUrl(raw) {
    let s = String(raw || '').trim();
    if (!s) throw new ResearchError('Enter the business website address.');
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) && !/^https?:\/\//i.test(s)) throw new ResearchError('Only http and https addresses are supported.');
    if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
    let url;
    try { url = new URL(s); } catch { throw new ResearchError('That does not look like a website address.'); }
    if (!['http:', 'https:'].includes(url.protocol)) throw new ResearchError('Only http and https addresses are supported.');
    if (url.port && !['80', '443'].includes(url.port)) throw new ResearchError('Only standard web ports are supported.');
    if (url.username || url.password) throw new ResearchError('Addresses with credentials are not supported.');
    url.hash = '';
    return url;
}

async function assertPublicHost(url) {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
        throw new ResearchError('That address is not a public website.');
    }
    let addresses;
    try {
        addresses = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    } catch {
        throw new ResearchError(`Could not find ${host}. Check the address.`);
    }
    if (!addresses.length || addresses.some((a) => isPrivateIP(a.address))) {
        throw new ResearchError('That address is not a public website.');
    }
}

async function readCapped(res) {
    const reader = res.body?.getReader();
    if (!reader) return '';
    const chunks = [];
    let total = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) { await reader.cancel().catch(() => {}); break; }
        chunks.push(value);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
}

async function fetchPage(startUrl, signal) {
    let url = startUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        await assertPublicHost(url);
        const res = await fetch(url, {
            redirect: 'manual',
            signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SiteBuilder/1.0)', Accept: 'text/html,text/plain;q=0.9' },
        });
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
            url = normalizeUrl(new URL(res.headers.get('location'), url).toString());
            continue;
        }
        if (!res.ok) throw new ResearchError(`The website answered with an error (${res.status}).`);
        const type = res.headers.get('content-type') || '';
        if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) throw new ResearchError('That address is not a web page.');
        return { url, html: await readCapped(res) };
    }
    throw new ResearchError('The website redirected too many times.');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodeEntities(s) {
    return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
        if (e[0] === '#') {
            const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : m;
        }
        return ENTITIES[e.toLowerCase()] ?? m;
    });
}

export function htmlToText(html) {
    const title = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim());
    const meta = decodeEntities(html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] || '');
    // Phone and email links carry facts the visible text often omits.
    const tels = [...html.matchAll(/href=["']tel:([^"']+)["']/gi)].map((m) => m[1]);
    const mails = [...html.matchAll(/href=["']mailto:([^"'?]+)/gi)].map((m) => m[1]);
    const body = html
        .replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, ' ');
    const text = decodeEntities(body).replace(/[ \t\r\f\v]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    return { title, meta, text, tels: [...new Set(tels)], mails: [...new Set(mails)] };
}

function sameSiteLinks(html, base) {
    const links = new Set();
    for (const m of html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)) {
        try {
            const u = new URL(m[1], base);
            if (u.hostname === base.hostname && EXTRA_PAGE_HINT.test(u.pathname) && u.pathname !== base.pathname) {
                u.hash = ''; u.search = '';
                links.add(u.toString());
            }
        } catch { /* ignore bad hrefs */ }
    }
    return [...links].slice(0, 3);
}

// Reads the home page plus up to three same-site pages that look like
// about/services/contact, all inside one time budget. Returns plain text.
export async function researchBusinessSite(rawUrl, { timeoutMs = 9000 } = {}) {
    const start = normalizeUrl(rawUrl);
    const signal = AbortSignal.timeout(timeoutMs);
    let home;
    try {
        home = await fetchPage(start, signal);
    } catch (e) {
        if (e instanceof ResearchError) throw e;
        throw new ResearchError(e?.name === 'TimeoutError' ? 'The website took too long to answer.' : 'Could not read that website.');
    }
    const pages = [{ url: home.url.toString(), ...htmlToText(home.html) }];
    const extra = await Promise.allSettled(sameSiteLinks(home.html, home.url).map((u) => fetchPage(normalizeUrl(u), signal)));
    for (const r of extra) if (r.status === 'fulfilled') pages.push({ url: r.value.url.toString(), ...htmlToText(r.value.html) });

    let budget = MAX_TEXT;
    const parts = [];
    for (const p of pages) {
        const head = `# PAGE ${p.url}\nTITLE: ${p.title}\nDESCRIPTION: ${p.meta}\nPHONE LINKS: ${p.tels.join(', ')}\nEMAIL LINKS: ${p.mails.join(', ')}\n`;
        const body = p.text.slice(0, Math.max(0, budget - head.length));
        parts.push(head + body);
        budget -= head.length + body.length;
        if (budget <= 0) break;
    }
    return { url: home.url.toString(), pages: pages.map((p) => p.url), text: parts.join('\n\n') };
}

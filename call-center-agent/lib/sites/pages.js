// ═══════════════════════════════════════════════════════════════════════════
// SITE PAGES & LANGUAGES — the parts of a talking website beyond its home page
// ═══════════════════════════════════════════════════════════════════════════
// A site can have extra pages (guides, a training simulator, videos, legal
// text…), each built from a fixed set of content blocks, and a second
// language. Like the home page, the AI and the import tools only ever fill
// these fields; the templates draw them. Everything is length-limited and
// unknown fields are dropped, so a page can never carry markup or scripts.
//
//   site.pages   [{ slug, nav, menu, kicker, title, intro, image, blocks }]
//   site.i18n    { en: { content, pages } }   same shapes, other language;
//                pages keep the primary language's slugs, matched by order
// ═══════════════════════════════════════════════════════════════════════════

import { sanitizeContent, sanitizeLang } from '@/lib/sites/schema';

export const SITE_LANGS = ['es', 'en'];
export const MAX_PAGES = 8;

// Spec language for the sanitizer:
//   120                      one line of text, at most 120 characters
//   { $para: 900 }           text that keeps its paragraph breaks
//   { $oneOf: [...] }        one of these values (the first is the default)
//   { $int: [min, max, d] }  a whole number
//   { $ints: [n, min, max] } n whole numbers
//   { $youtube: true }       an 11-character YouTube video id
//   { $image: true }         a photo slot ('cine1'…) or one of the site's own assets
//   { $url: true }           an https:// address
//   { $list: n, $of: spec }  at most n entries
//   { field: spec, … }       an object (field names never start with $)
const STEP_OPTION = { text: 300, quality: { $oneOf: ['best', 'mistake', 'harmful'] }, feedback: 600 };

export const BLOCKS = {
    // Numbered glass cards: steps of a method, lessons, values, or plans
    // and packages (meta = a price or a short fact, points = what's included).
    cards: { heading: 90, kicker: 60, intro: 500, items: { $list: 8, $of: { title: 90, meta: 80, body: { $para: 1200 }, points: { $list: 8, $of: 160 } } } },
    // A person: the owner, a doctor, the chef.
    person: { kicker: 60, name: 90, role: 140, body: { $para: 1500 }, image: { $image: true } },
    // Photos of the place, each with a caption.
    gallery: { heading: 90, intro: 400, items: { $list: 12, $of: { image: { $image: true }, caption: 120 } } },
    // Pick a stage to read it: disease stages, treatment phases, a process.
    stages: { heading: 90, intro: 700, note: 240, items: { $list: 10, $of: { label: 30, title: 100, summary: 240, body: { $para: 1200 }, tips: { $list: 8, $of: 300 } } } },
    // What to do when…: emergency or safety steps, each with its urgency.
    protocols: { heading: 90, intro: 500, note: 160, phone: 20, items: { $list: 6, $of: { title: 100, level: { $oneOf: ['urgent', 'critical', 'info'] }, summary: 300, signs: 400, steps: { $list: 10, $of: 300 } } } },
    // YouTube videos; the player loads only after a click.
    videos: { heading: 90, intro: 500, note: 300, items: { $list: 24, $of: { youtube: { $youtube: true }, title: 120, body: 300, tag: 40 } } },
    // Choose-the-best-response trainer: each scenario is a few decisions.
    scenarios: {
        heading: 90, intro: 700, meter: 40, note: 300,
        items: {
            $list: 8,
            $of: {
                title: 120, tag: 80, level: 30, brief: 300, opening: 700, context: 700,
                image: { $image: true }, image_end: { $image: true },
                steps: { $list: 4, $of: { label: 40, situation: 500, options: { $list: 4, $of: STEP_OPTION } } },
                ending: 700, lesson: 500,
            },
        },
    },
    // A calm countdown (e.g. "the 90-second pause").
    timer: { heading: 90, kicker: 60, body: 600, intro: 400, done: 240, seconds: { $int: [10, 900, 90] } },
    // A breathing pacer: in, hold, out (seconds).
    breathing: { heading: 90, kicker: 60, body: 600, intro: 400, pattern: { $ints: [3, 0, 12] } },
    quote: { text: 400, by: 80 },
    // Long text: privacy notice, terms, an article.
    text: { heading: 120, body: { $para: 8000 } },
    // A closing call to action. "link" opens an outside https address (a
    // payment page, a booking system) in a new tab.
    cta: { heading: 120, body: 400, label: 50, action: { $oneOf: ['talk', 'call', 'whatsapp', 'page', 'link'] }, page: 40, url: { $url: true } },
    // A contact form. It needs somewhere to send to: on a site exported for
    // Netlify it posts to Netlify Forms (name = the form's inbox); elsewhere
    // the block shows the direct ways to get in touch instead.
    form: {
        heading: 90, intro: 500, name: 40, submit: 40, success: 300, error: 240, note: 240,
        fields: { $list: 8, $of: { field: { $oneOf: ['name', 'email', 'phone', 'interest', 'message', 'date'] }, label: 60, placeholder: 80, required: { $oneOf: ['no', 'yes'] }, options: { $list: 10, $of: 80 } } },
    },
};
export const BLOCK_KINDS = Object.keys(BLOCKS);

const PAGE = {
    slug: 40, nav: 30, menu: { $oneOf: ['main', 'footer'] }, kicker: 80, title: 120, intro: 700,
    image: { $image: true },
};

const SLOTS = ['cine1', 'cine2', 'cine3', 'cine4'];
const ASSET_RE = /^\/api\/sites\/assets\/[A-Za-z0-9_-]{1,128}\/[A-Za-z0-9-]{8,64}\.(?:jpg|png|webp)$/;

function line(v, max) {
    if (v === undefined || v === null || typeof v === 'object') return '';
    return String(v).replace(/\s+/g, ' ').trim().slice(0, max);
}
function para(v, max) {
    if (typeof v !== 'string') return '';
    return v.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}

function cleanNode(spec, v) {
    if (typeof spec === 'number') return line(v, spec);
    if (spec.$para) return para(v, spec.$para);
    if (spec.$oneOf) return spec.$oneOf.includes(v) ? v : spec.$oneOf[0];
    if (spec.$int) {
        const [min, max, d] = spec.$int;
        const n = Math.round(Number(v));
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
    }
    if (spec.$ints) {
        const [count, min, max] = spec.$ints;
        const arr = Array.isArray(v) ? v : [];
        return Array.from({ length: count }, (_, i) => {
            const n = Math.round(Number(arr[i]));
            return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 4;
        });
    }
    if (spec.$youtube) return typeof v === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v) ? v : '';
    if (spec.$url) {
        if (typeof v !== 'string' || v.length > 400) return '';
        try { return new URL(v).protocol === 'https:' ? v : ''; } catch { return ''; }
    }
    if (spec.$image) return typeof v === 'string' && (SLOTS.includes(v) || ASSET_RE.test(v)) ? v : '';
    if (spec.$list) {
        const arr = Array.isArray(v) ? v : [];
        return arr.slice(0, spec.$list).map((x) => cleanNode(spec.$of, x)).filter(hasText);
    }
    const out = {};
    for (const [k, s] of Object.entries(spec)) out[k] = cleanNode(s, v?.[k]);
    return out;
}

// True when a value carries any text (fixed choices and numbers don't count).
function hasText(v) {
    if (typeof v === 'string') return v.length > 0;
    if (Array.isArray(v)) return v.some(hasText);
    if (v && typeof v === 'object') return Object.values(v).some(hasText);
    return false;
}

export function slugify(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

export function sanitizeBlock(input) {
    const kind = BLOCK_KINDS.includes(input?.kind) ? input.kind : null;
    if (!kind) return null;
    const block = { kind, ...cleanNode(BLOCKS[kind], input) };
    return hasText({ ...block, kind: '' }) ? block : null;
}

export function sanitizePages(input) {
    const arr = Array.isArray(input) ? input : [];
    const seen = new Set();
    const out = [];
    for (const raw of arr.slice(0, MAX_PAGES)) {
        const page = cleanNode(PAGE, raw);
        page.slug = slugify(page.slug || page.nav || page.title);
        if (!page.slug || seen.has(page.slug)) continue;
        seen.add(page.slug);
        page.blocks = (Array.isArray(raw?.blocks) ? raw.blocks : []).slice(0, 14).map(sanitizeBlock).filter(Boolean);
        if (!page.title && !page.blocks.length) continue;
        out.push(page);
    }
    return out;
}

// Other-language copies. Their pages take the primary pages' slugs, in order,
// so the language switch keeps the visitor on the same page.
export function sanitizeI18n(input, primaryLang, primaryPages = []) {
    const out = {};
    for (const lang of SITE_LANGS) {
        if (lang === primaryLang || !input?.[lang]) continue;
        const pages = sanitizePages(input[lang].pages).slice(0, primaryPages.length);
        pages.forEach((p, i) => { p.slug = primaryPages[i].slug; });
        out[lang] = { content: sanitizeContent(input[lang].content), pages };
    }
    return out;
}

// Languages a site can be read in, primary first.
export function siteLangs(site) {
    const primary = sanitizeLang(site?.lang);
    const alts = SITE_LANGS.filter((l) => l !== primary && site?.i18n?.[l]?.content?.hero_headline);
    return [primary, ...alts];
}

function mergeContent(base = {}, alt = {}) {
    const out = { ...base };
    for (const [k, v] of Object.entries(alt)) {
        if (Array.isArray(v) ? v.length : v) out[k] = v;
    }
    return out;
}

// The site as a visitor of `requested` language sees it. Missing pieces of a
// translation fall back to the primary language rather than disappearing.
export function localizeSite(site, requested) {
    const langs = siteLangs(site);
    const lang = langs.includes(requested) ? requested : langs[0];
    const pages = Array.isArray(site?.pages) ? site.pages : [];
    if (lang === langs[0]) return { ...site, lang, langs, primary_lang: langs[0], pages };
    const alt = site.i18n[lang] || {};
    const altPages = Array.isArray(alt.pages) ? alt.pages : [];
    return {
        ...site,
        lang,
        langs,
        primary_lang: langs[0],
        content: mergeContent(site.content, alt.content),
        pages: pages.map((p) => altPages.find((a) => a.slug === p.slug) || p),
    };
}

// Links between a site's pages, for the public site (/s/slug) and the
// private preview (/preview/bid?k=key) alike.
// langPrefix (static exports): /en/page instead of ?lang=en, since plain
// files can't read the query.
export function siteHref(links, { page = '', lang = '', hash = '' } = {}) {
    const alt = lang && links && lang !== links.primary ? lang : '';
    if (links?.langPrefix) {
        let path = `${alt ? `/${alt}` : ''}${page ? `/${page}` : ''}`;
        if (!page) path = alt ? `/${alt}/` : '/';
        return `${path}${hash ? `#${hash}` : ''}`;
    }
    if (!links?.base) return hash ? `#${hash}` : '#';
    const q = new URLSearchParams();
    if (links.key) q.set('k', links.key);
    if (lang && lang !== links.primary) q.set('lang', lang);
    const qs = q.toString();
    return `${links.base}${page ? `/${page}` : ''}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}

// Resolves a page or scenario image: a photo slot name or an asset URL.
export function resolveImage(site, ref) {
    if (!ref) return '';
    if (SLOTS.includes(ref)) return site?.images?.[ref] || '';
    return ASSET_RE.test(ref) ? ref : '';
}

// The business's logo: one of the site's own assets, or '' for none.
export function siteLogo(site) {
    return typeof site?.logo === 'string' && ASSET_RE.test(site.logo) ? site.logo : '';
}

// The depth map made for a photo (site.depth_maps, keyed by the photo
// asset's id), which turns it into a 3D scene. '' when there is none.
export function depthFor(site, src) {
    const id = String(src || '').match(/\/([A-Za-z0-9-]{8,64})\.(?:jpg|png|webp)$/)?.[1];
    const map = id ? site?.depth_maps?.[id] : '';
    return typeof map === 'string' && ASSET_RE.test(map) ? map : '';
}

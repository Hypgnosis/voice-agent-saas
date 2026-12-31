'use client';
// ═══════════════════════════════════════════════════════════════════════════
// CINEMATIC — a talking website told as four film stills.
// Each section is a full-screen scene (one Nano Banana 3 frame of the same
// world: opening, craft, details, welcome) that stays pinned while the next
// one slides over it. Giant display type assembles letter by letter, glass
// panels carry the facts, and the concierge card is the voice agent itself.
//
// Motion budget: CSS does the entrances (works before hydration, off for
// reduced motion); one passive scroll listener writes --p (0 → 1) on each
// scene so the covered scene dims, eases back and its text drifts away.
// Phones and short screens drop the pinning, so no content is ever clipped.
//
// 3D: a photo with a depth map (site.depth_maps) becomes a DepthPhoto, a
// real photo the camera moves inside. Pages: site.pages are extra chapters
// (guides, a simulator, videos…) drawn from CinemaBlocks, each opening on
// its own scene. Languages: the route hands over the site already in the
// visitor's language (localizeSite), and the switch links to the other one.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, Globe, MapPin, Mail, Menu as MenuIcon, MessageCircle, Mic, Phone, X } from 'lucide-react';
import TalkWidget, { TalkButton } from '@/components/sites/TalkWidget';
import { Kinetic, Reveal, CountUp } from '@/components/sites/Motion';
import { telHref, waHref } from '@/components/sites/ClinicTemplate';
import { CINEMA_TYPE } from '@/components/sites/cinemaFonts';
import DepthPhoto from '@/components/sites/DepthPhoto';
import CinemaBlocks from '@/components/sites/CinemaBlocks';
import { LABELS, PALETTES } from '@/lib/sites/schema';
import { depthFor, resolveImage, siteHref, siteLogo } from '@/lib/sites/pages';

const CSS = `
.cine { --glass: rgba(14,12,11,.42); --glass-line: rgba(255,255,255,.14); --ink: #f4f1ec; --mute: rgba(244,241,236,.68); --muted: var(--mute); --surface: #161311; --line: var(--glass-line); }
.cine-glass { background: var(--glass); border: 1px solid var(--glass-line); -webkit-backdrop-filter: blur(18px) saturate(140%); backdrop-filter: blur(18px) saturate(140%); box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 20px 50px -30px rgba(0,0,0,.8); }
.cine-scene { position: relative; }
.cine-stage { position: relative; min-height: var(--scene-h, 100svh); overflow: hidden; }
@media (min-width: 768px) and (min-height: 620px) {
  .cine-scene { height: calc(var(--scene-h, 100svh) * var(--span, 1.55)); }
  .cine-stage { position: sticky; top: 0; height: var(--scene-h, 100svh); min-height: 0; }
}
.cine-frame { position: absolute; inset: 0; transform: scale(calc(1 + var(--p, 0) * .07)); transform-origin: 50% 40%; will-change: transform; }
.cine-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.cine-shade { position: absolute; inset: 0; background: #070605; opacity: calc(var(--p, 0) * .62); pointer-events: none; }
.cine-copy { transform: translate3d(0, calc(var(--p, 0) * -7vh), 0); opacity: calc(1 - var(--p, 0) * 1.35); }
.cine-letter { display: inline-block; }
.cine-hero .cine-copy { container-type: inline-size; } /* the giant word sizes to the site, not the window */
@media (prefers-reduced-motion: no-preference) {
  .cine-hero .cine-photo { animation: cine-push 3.2s cubic-bezier(.16,1,.3,1) both; }
  .cine-letter { animation: cine-letter 1.25s cubic-bezier(.16,1,.3,1) both; animation-delay: calc(var(--i) * 65ms + 250ms); }
  .cine-rise { animation: cine-rise 1s cubic-bezier(.16,1,.3,1) both; animation-delay: var(--d, 900ms); }
  .cine-scene[data-in="0"] .cine-photo { transform: scale(1.1); }
  .cine-scene[data-in="1"] .cine-photo { transform: scale(1); transition: transform 2.6s cubic-bezier(.16,1,.3,1); }
  .cine-cue::after { content: ''; position: absolute; left: 0; top: 0; width: 100%; height: 40%; background: currentColor; animation: cine-cue 2.2s ease-in-out infinite; }
  .cine-pulse { animation: cine-pulse 2.4s ease-out infinite; }
}
@keyframes cine-push { from { transform: scale(1.16); filter: brightness(.55); } to { transform: scale(1); filter: none; } }
@keyframes cine-letter { from { opacity: 0; transform: translate3d(0, 38%, 0) rotate(2deg); filter: blur(10px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes cine-rise { from { opacity: 0; transform: translate3d(0, 18px, 0); } to { opacity: 1; transform: none; } }
@keyframes cine-cue { 0% { transform: translateY(-100%); } 100% { transform: translateY(260%); } }
@keyframes cine-pulse { 0% { box-shadow: 0 0 0 0 rgba(255,255,255,.45); } 70%, 100% { box-shadow: 0 0 0 12px rgba(255,255,255,0); } }
@media (prefers-reduced-motion: reduce) { .cine-frame, .cine-copy { transform: none !important; } .cine-copy { opacity: 1 !important; } }
`;

function findScrollParent(el) {
    for (let node = el?.parentElement; node; node = node.parentElement) {
        const { overflowY } = getComputedStyle(node);
        if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
    }
    return null;
}

// Scene height (the editor previews inside a scrolling pane, not the window),
// per-scene scroll progress --p, and data-in once a scene first shows.
function useScenes(rootRef) {
    useEffect(() => {
        const root = rootRef.current;
        if (!root) return undefined;
        const scroller = findScrollParent(root);
        const scenes = [...root.querySelectorAll('[data-scene]')];
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let frame = 0;
        const viewH = () => (scroller ? scroller.clientHeight : window.innerHeight);
        const update = () => {
            frame = 0;
            const top = scroller ? scroller.getBoundingClientRect().top : 0;
            const h = viewH();
            for (const el of scenes) {
                const r = el.getBoundingClientRect();
                if (el.dataset.in === '0' && r.top - top < h * 0.8) el.dataset.in = '1';
                if (reduced) continue;
                const stage = el.firstElementChild;
                const travel = el.offsetHeight - (stage?.offsetHeight || h);
                const p = travel > 40 ? Math.min(1, Math.max(0, (top - r.top) / travel)) : 0;
                el.style.setProperty('--p', p.toFixed(3));
            }
        };
        const measure = () => { root.style.setProperty('--scene-h', `${viewH()}px`); update(); };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
        measure();
        const target = scroller || window;
        target.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', measure);
        return () => {
            target.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', measure);
            if (frame) cancelAnimationFrame(frame);
        };
    }, [rootRef]);
}

// The giant word always fits on one line: the CSS size is a guess from the
// letter count, and this shrinks it (--fit < 1) when the real letters of
// that typeface are wider than the scene. Widths come from layout, so the
// letters' entrance transforms don't skew the measurement.
function useFitWord(ref, word) {
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        let raf = 0;
        const fit = () => {
            raf = 0;
            el.style.setProperty('--fit', '1');
            const avail = el.clientWidth;
            const natural = [...el.children].reduce((w, s) => w + s.offsetWidth, 0);
            el.style.setProperty('--fit', avail > 0 && natural > avail ? ((avail / natural) * 0.97).toFixed(4) : '1');
        };
        const schedule = () => { if (!raf) raf = requestAnimationFrame(fit); };
        fit();
        document.fonts?.ready.then(schedule).catch(() => {});
        const ro = new ResizeObserver(schedule);
        if (el.parentElement) ro.observe(el.parentElement);
        return () => { ro.disconnect(); if (raf) cancelAnimationFrame(raf); };
    }, [ref, word]);
}

function useScrolled(rootRef) {
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        const scroller = findScrollParent(rootRef.current);
        const target = scroller || window;
        const read = () => setScrolled((scroller ? scroller.scrollTop : window.scrollY) > 40);
        read();
        target.addEventListener('scroll', read, { passive: true });
        return () => target.removeEventListener('scroll', read);
    }, [rootRef]);
    return scrolled;
}

// A photo (in 3D when it has a depth map), or a deliberate dark gradient
// while it's still being rendered.
function Frame({ src, depth, accent, priority = false }) {
    let inner;
    if (src && depth) inner = <DepthPhoto src={src} depth={depth} priority={priority} />;
    // eslint-disable-next-line @next/next/no-img-element
    else if (src) inner = <img src={src} alt="" className="cine-photo" fetchPriority={priority ? 'high' : undefined} />;
    else inner = <div className="cine-photo" style={{ background: `radial-gradient(120% 90% at 70% 30%, ${accent}55, transparent 60%), linear-gradient(180deg, #1a1612, #0a0908)` }} />;
    return <div className="cine-frame">{inner}</div>;
}

// The business's logo on a light badge: logos are made for white paper, and
// most would vanish on the dark film palette.
function Logo({ src, size = 40, alt = '' }) {
    if (!src) return null;
    return (
        <span className="grid shrink-0 place-items-center overflow-hidden rounded-[28%] bg-[#FBFAF7] shadow-[0_6px_24px_-10px_rgba(0,0,0,.8)] ring-1 ring-white/20" style={{ width: size, height: size }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className="h-full w-full object-contain" />
        </span>
    );
}

// Language switch: plain links, so each language has its own address.
function LangSwitch({ langs, lang, hrefFor, t, compact = false }) {
    if (!langs || langs.length < 2) return null;
    return (
        <nav aria-label={t.language} className={`cine-glass flex shrink-0 items-center rounded-full p-1 text-[12px] ${compact ? '' : 'gap-0.5'}`}>
            {!compact && <Globe size={13} className="mx-1.5 opacity-60" aria-hidden="true" />}
            {langs.map((l) => (
                <a
                    key={l}
                    href={hrefFor(l)}
                    hrefLang={l}
                    lang={l}
                    aria-current={l === lang ? 'true' : undefined}
                    title={t.langName[l]}
                    className={`rounded-full px-2.5 py-1 uppercase tracking-[0.12em] ${l === lang ? 'bg-white text-[#0a0908]' : 'hover:bg-white/10'}`}
                    style={l === lang ? undefined : { color: 'var(--mute)' }}
                >
                    {l}
                </a>
            ))}
        </nav>
    );
}

// Full-screen menu: every page as a giant line of type, plus the home
// page's sections, the language and the direct ways to reach the business.
function MenuOverlay({ open, onClose, preview, type, t, glow, pages, current, sections, hrefFor, langSwitch, tel, wa, phone, logo }) {
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        const root = document.documentElement;
        const prev = root.style.overflow;
        root.style.overflow = 'hidden';
        window.addEventListener('keydown', onKey);
        return () => { root.style.overflow = prev; window.removeEventListener('keydown', onKey); };
    }, [open, onClose]);
    if (!open) return null;
    return (
        <div role="dialog" aria-modal="true" aria-label={t.menu} className={`${preview ? 'absolute' : 'fixed'} inset-0 z-[80] overflow-y-auto`} style={{ background: 'rgba(10,9,8,.92)', WebkitBackdropFilter: 'blur(24px)', backdropFilter: 'blur(24px)' }}>
            <div className="mx-auto flex min-h-full max-w-[1400px] flex-col px-5 pb-10 pt-5 sm:px-10">
                <div className="flex items-center justify-between gap-4">
                    <Logo src={logo} size={42} />
                    {langSwitch}
                    <button type="button" onClick={onClose} aria-label={t.closeMenu} className="cine-glass ml-auto grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"><X size={18} /></button>
                </div>
                <nav className="mt-10 flex-1" aria-label={t.menu}>
                    <ol className="space-y-1">
                        <li><a href={hrefFor('')} onClick={onClose} className="group flex items-baseline gap-4 py-1.5" style={{ fontFamily: type.family, ...type.heading }}>
                            <span className="num w-8 shrink-0 text-[12px]" style={{ color: glow }}>00</span>
                            <span className={`text-[2.4rem] leading-[1.05] transition-opacity sm:text-[4rem] ${current ? 'opacity-60 group-hover:opacity-100' : ''}`}>{t.home}</span>
                        </a></li>
                        {pages.map((pg, i) => (
                            <li key={pg.slug}><a href={hrefFor(pg.slug)} onClick={onClose} aria-current={current === pg.slug ? 'page' : undefined} className="group flex items-baseline gap-4 py-1.5" style={{ fontFamily: type.family, ...type.heading }}>
                                <span className="num w-8 shrink-0 text-[12px]" style={{ color: glow }}>{String(i + 1).padStart(2, '0')}</span>
                                <span className={`text-[2.4rem] leading-[1.05] transition-opacity sm:text-[4rem] ${current === pg.slug ? '' : 'opacity-60 group-hover:opacity-100'}`}>{pg.nav || pg.title}</span>
                            </a></li>
                        ))}
                    </ol>
                </nav>
                <div className="mt-10 grid gap-6 border-t pt-6 text-[14px] sm:grid-cols-2" style={{ borderColor: 'var(--glass-line)' }}>
                    {sections.length > 0 && (
                        <ul className="flex flex-wrap gap-x-5 gap-y-2" style={{ color: 'var(--mute)' }}>
                            {sections.map(([id, label]) => <li key={id}><a href={hrefFor('', id)} onClick={onClose} className="hover:text-white">{label}</a></li>)}
                        </ul>
                    )}
                    <div className="flex flex-wrap gap-2.5 sm:justify-end">
                        {tel && <a href={tel} className="cine-glass inline-flex items-center gap-2 rounded-full px-4 py-2.5"><Phone size={15} /> {phone}</a>}
                        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="cine-glass inline-flex items-center gap-2 rounded-full px-4 py-2.5"><MessageCircle size={15} /> {t.whatsapp}</a>}
                    </div>
                </div>
            </div>
        </div>
    );
}

// A chapter page: it opens on its own scene, then its blocks.
function PageView({ site, page, ctx, n, total, next, hrefFor }) {
    const { t, type, glow, accent } = ctx;
    const src = resolveImage(site, page.image);
    const nextSrc = next ? resolveImage(site, next.image) : '';
    return (
        <>
            {src ? (
                <section id="top" data-scene data-in="1" className="cine-scene cine-hero" style={{ '--span': 1.15 }}>
                    <div className="cine-stage">
                        <Frame src={src} depth={depthFor(site, src)} accent={accent} priority />
                        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,.08) 30%, rgba(0,0,0,.35) 55%, rgba(0,0,0,.9) 100%)' }} />
                        <div className="cine-shade" />
                        <div className="cine-copy relative flex h-full min-h-[inherit] flex-col justify-end px-5 pb-16 pt-28 sm:px-10 sm:pb-20">
                            <div className="mx-auto w-full max-w-[1400px]">
                                {n > 0 && <div className="cine-rise" style={{ '--d': '300ms' }}><Index n={n} total={total} label={page.nav || page.title} /></div>}
                                {page.kicker && <p className="cine-rise mt-6 text-[12px] uppercase tracking-[0.28em]" style={{ color: glow, '--d': '450ms' }}>{page.kicker}</p>}
                                <Kinetic as="h1" text={page.title} className="mt-4 max-w-5xl text-[2.6rem] leading-[1] sm:text-[clamp(3.4rem,6.4vw,6.6rem)]" style={{ fontFamily: type.family, ...type.heading, textShadow: '0 10px 50px rgba(0,0,0,.35)' }} />
                                {page.intro && <p className="cine-rise mt-6 max-w-2xl text-[15px] leading-relaxed sm:text-[17px]" style={{ color: 'var(--mute)', '--d': '900ms' }}>{page.intro}</p>}
                            </div>
                        </div>
                    </div>
                </section>
            ) : (
                <section id="top" className="relative px-5 pb-4 pt-32 sm:px-10 sm:pt-40" style={{ background: `radial-gradient(70% 60% at 85% 0%, ${accent}40, transparent 70%)` }}>
                    <div className="mx-auto max-w-[1400px]">
                        {n > 0 && <Index n={n} total={total} label={page.nav || page.title} />}
                        {page.kicker && <p className={`${n > 0 ? 'mt-6' : ''} text-[12px] uppercase tracking-[0.28em]`} style={{ color: glow }}>{page.kicker}</p>}
                        <Kinetic as="h1" text={page.title} className="mt-4 max-w-5xl text-[2.4rem] leading-[1.02] sm:text-[4.6rem]" style={{ fontFamily: type.family, ...type.heading }} />
                        {page.intro && <p className="mt-6 max-w-2xl text-[15px] leading-relaxed sm:text-[17px]" style={{ color: 'var(--mute)' }}>{page.intro}</p>}
                    </div>
                </section>
            )}
            <div className="relative z-10" style={{ background: '#0a0908' }}>
                <CinemaBlocks blocks={page.blocks} ctx={ctx} />
                {next && (
                    <a href={hrefFor(next.slug)} className="group relative block h-[62svh] min-h-[380px] overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {nextSrc && <img src={nextSrc} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-[1.6s] ease-out group-hover:scale-[1.04] group-hover:opacity-90" />}
                        <span className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #0a0908 0%, rgba(10,9,8,.35) 35%, rgba(10,9,8,.75) 100%)' }} />
                        <span className="relative mx-auto flex h-full max-w-[1400px] flex-col justify-end px-5 pb-14 sm:px-10">
                            <span className="text-[11px] uppercase tracking-[0.3em]" style={{ color: glow }}>{t.next}</span>
                            <span className="mt-3 flex items-end justify-between gap-6">
                                <span className="text-[2.6rem] leading-[1] sm:text-[clamp(3.4rem,6vw,6rem)]" style={{ fontFamily: type.family, ...type.heading }}>{next.nav || next.title}</span>
                                <span className="mb-2 grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-[#0a0908] transition-transform group-hover:translate-x-1"><ArrowRight size={20} /></span>
                            </span>
                        </span>
                    </a>
                )}
            </div>
        </>
    );
}

function Index({ n, total, label }) {
    return (
        <p className="flex items-center gap-3 text-[11px] uppercase tracking-[0.28em]" style={{ color: 'var(--mute)' }}>
            <span className="num" style={{ color: 'var(--ink)' }}>{String(n).padStart(2, '0')}</span>
            <span className="h-px w-8" style={{ background: 'var(--glass-line)' }} />
            <span>{label}</span>
            <span className="num opacity-60">/ {String(total).padStart(2, '0')}</span>
        </p>
    );
}

// Headline with its last word set in the face's italic (when it has one).
function Display({ text, type, className, style, as: Tag = 'h2', accent }) {
    const words = String(text || '').trim().split(/\s+/);
    if (!type.italic || words.length < 2) return <Tag className={className} style={{ fontFamily: type.family, ...type.heading, ...style }}>{text}</Tag>;
    const last = words.pop();
    return (
        <Tag className={className} style={{ fontFamily: type.family, ...type.heading, ...style }}>
            {words.join(' ')} <em className="italic" style={{ color: accent }}>{last}</em>
        </Tag>
    );
}

// links: { base, key, primary } for page and language addresses (see
// siteHref); page: the slug of the chapter being shown, '' for home.
export default function CinemaTemplate({ site, slug, whatsapp = '', preview = false, links = null, page = '' }) {
    const rootRef = useRef(null);
    const wordRef = useRef(null);
    const [menuOpen, setMenuOpen] = useState(false);
    useScenes(rootRef);
    const scrolled = useScrolled(rootRef);

    const c = site.content || {};
    const p = PALETTES[site.palette] || PALETTES.sage;
    const lang = site.lang === 'es' ? 'es' : 'en';
    const t = LABELS[lang];
    const type = CINEMA_TYPE[site.typeface] || CINEMA_TYPE.luxe;
    const images = site.images || {};
    const brand = c.brand_name || '';
    const logo = siteLogo(site);
    const agent = c.agent_name || t.assistant;
    const tel = telHref(c.phone);
    const wa = waHref(whatsapp, t.whatsappText);
    const maps = c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}` : null;
    const big = (c.big_word || brand || '').trim().slice(0, 14);
    const glow = p.accentSoft;
    useFitWord(wordRef, `${big}|${site.typeface}`);

    const pages = Array.isArray(site.pages) ? site.pages : [];
    const mainPages = pages.filter((pg) => pg.menu !== 'footer');
    const current = page ? pages.find((pg) => pg.slug === page) : null;
    const langs = site.langs || [lang];
    // Addresses: another page (or home, with a section), and this page in another language.
    const hrefFor = (pg, hash = '') => (links ? siteHref(links, { page: pg, lang, hash }) : (hash ? `#${hash}` : '#top'));
    const langHref = (l) => (links ? siteHref(links, { page: current?.slug || '', lang: l }) : '#');
    const ctx = { site, t, type, glow, accent: p.accent, links, lang, preview, agent, tel, wa };

    const hasStory = c.about_body || c.highlights?.length;
    const hasServices = c.services?.length > 0;
    const hasVisit = c.address || c.phone || c.email || c.hours?.length || wa;
    const scenes = [true, hasStory, hasServices, hasVisit].filter(Boolean).length;
    let n = 1;

    const sections = [
        hasStory && ['story', c.about_heading ? t.about : t.story],
        hasServices && ['services', t.services],
        hasVisit && ['visit', t.visit],
        c.faqs?.length && ['faq', t.faq],
    ].filter(Boolean);
    // With chapters, the bar lists them; without, it jumps along the home page.
    const nav = mainPages.length
        ? mainPages.slice(0, 4).map((pg) => [pg.slug, pg.nav || pg.title, hrefFor(pg.slug)])
        : sections.map(([id, label]) => [id, label, current ? hrefFor('', id) : `#${id}`]);
    const hasMenu = pages.length > 0;
    const pageIndex = current ? mainPages.indexOf(current) : -1;
    const nextPage = pageIndex >= 0 ? (mainPages[pageIndex + 1] || null) : null;
    const langSwitch = <LangSwitch langs={langs} lang={lang} hrefFor={langHref} t={t} />;

    const pill = 'inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm !font-semibold';

    return (
        <div
            ref={rootRef}
            lang={lang}
            className={`cine ${type.font.variable} ${preview ? 'relative' : 'min-h-screen'} w-full overflow-x-clip`}
            style={{ background: '#0a0908', color: 'var(--ink)', '--accent': p.accent }}
        >
            <style>{CSS}</style>

            {/* Navigation floats over the scenes */}
            <header className="sticky top-0 z-50 -mb-16 h-16 px-4 sm:px-7">
                <div className={`mx-auto flex h-full max-w-[1400px] items-center justify-between gap-4 transition-[background,backdrop-filter] duration-300 ${scrolled ? 'rounded-b-2xl px-3 [backdrop-filter:blur(14px)] bg-black/30' : ''}`}>
                    {/* Phones: the name may take two lines rather than lose its end */}
                    <a href={hrefFor('')} className="flex min-w-0 items-center gap-3" aria-label={brand}>
                        <Logo src={logo} size={42} />
                        <span className="line-clamp-2 min-w-0 text-[12px] uppercase leading-[1.3] tracking-[0.2em] sm:line-clamp-none sm:truncate sm:text-[15px] sm:tracking-[0.32em]" style={{ fontFamily: type.family }}>{brand}</span>
                    </a>
                    {nav.length > 0 && (
                        <nav className={`cine-glass hidden items-center gap-1 rounded-full p-1 ${hasMenu ? 'xl:flex' : 'md:flex'}`}>
                            {nav.map(([id, label, href]) => (
                                <a key={id} href={href} aria-current={current?.slug === id ? 'page' : undefined} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[13px] ${current?.slug === id ? 'bg-white/15 text-white' : 'hover:bg-white/10'}`} style={current?.slug === id ? undefined : { color: 'var(--mute)' }}>{label}</a>
                            ))}
                        </nav>
                    )}
                    <div className="flex shrink-0 items-center gap-2">
                        <div className="hidden sm:block">{langSwitch}</div>
                        <TalkButton disabled={preview} className={`${hasMenu ? 'hidden sm:inline-flex' : 'inline-flex'} shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] !font-semibold text-[#0a0908] hover:bg-white/90`}>
                            <span className="cine-pulse h-2 w-2 rounded-full" style={{ background: p.accent }} /> {c.cta_label || t.talkTo(agent)}
                        </TalkButton>
                        {hasMenu && (
                            <button type="button" onClick={() => setMenuOpen(true)} aria-label={t.menu} aria-expanded={menuOpen} className="cine-glass inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] hover:bg-white/10">
                                <MenuIcon size={16} /> <span className="hidden sm:inline">{t.menu}</span>
                            </button>
                        )}
                    </div>
                </div>
            </header>
            <MenuOverlay
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                preview={preview}
                type={type}
                t={t}
                glow={glow}
                pages={pages}
                current={current?.slug || ''}
                sections={sections}
                hrefFor={hrefFor}
                langSwitch={langSwitch}
                tel={tel}
                wa={wa}
                phone={c.phone}
                logo={logo}
            />

            {current ? (
                <PageView site={site} page={current} ctx={ctx} n={pageIndex + 1} total={mainPages.length} next={nextPage || (pageIndex >= 0 ? { slug: '', nav: t.home, image: 'cine1' } : null)} hrefFor={hrefFor} />
            ) : (
            <>

            {/* 01 Opening */}
            <section id="top" data-scene data-in="1" className="cine-scene cine-hero" style={{ '--span': 1.6 }}>
                <div className="cine-stage">
                    <Frame src={images.cine1} depth={depthFor(site, images.cine1)} accent={p.accent} priority />
                    <div className="absolute inset-0 hidden sm:block" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 48%, rgba(0,0,0,.78) 100%)' }} />
                    <div className="absolute inset-0 sm:hidden" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,.05) 22%, rgba(0,0,0,.15) 40%, rgba(0,0,0,.88) 62%, rgba(0,0,0,.95) 100%)' }} />
                    <div className="cine-shade" />
                    <div className="cine-copy relative flex h-full min-h-[inherit] flex-col justify-between px-5 pb-24 pt-24 sm:px-10 sm:pb-20">
                        <div className="cine-rise" style={{ '--d': '700ms' }}>
                            {c.hero_kicker && <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.3em]" style={{ color: 'var(--mute)' }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: glow }} /> {c.hero_kicker}</p>}
                        </div>
                        {big && (
                            <h1 ref={wordRef} aria-label={big} className="pointer-events-none select-none whitespace-nowrap text-center leading-[0.86]" style={{ fontFamily: type.family, ...type.big, fontSize: `calc(clamp(3rem, ${(Math.min(19, 138 / Math.max(big.length, 5)) * type.scale).toFixed(2)}cqw, 17rem) * var(--fit, 1))`, textShadow: '0 10px 60px rgba(0,0,0,.35)' }}>
                                {[...big].map((ch, i) => (
                                    <span key={i} aria-hidden="true" className="cine-letter" style={{ '--i': i }}>{ch === ' ' ? '\u00a0' : ch}</span>
                                ))}
                            </h1>
                        )}
                        <div className="grid items-end gap-6 lg:grid-cols-[1fr_auto]">
                            <div className="cine-rise max-w-xl" style={{ '--d': '1100ms' }}>
                                {c.hero_headline && <Display as="p" type={type} accent={glow} text={c.hero_headline} className="text-[1.9rem] leading-[1.08] sm:text-[2.6rem]" />}
                                {c.hero_lede && <p className="mt-4 max-w-md text-[15px] leading-relaxed" style={{ color: 'var(--mute)' }}>{c.hero_lede}</p>}
                                <div className="mt-6 flex flex-wrap gap-2.5">
                                    <TalkButton disabled={preview} className={`${pill} bg-white text-[#0a0908] hover:bg-white/90`}><Mic size={16} /> {c.cta_label || t.talk}</TalkButton>
                                    {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={`${pill} cine-glass`}><MessageCircle size={16} /> {t.whatsapp}</a>}
                                    {tel && <a href={tel} className={`${pill} cine-glass`}><Phone size={16} /> {t.call}</a>}
                                </div>
                            </div>
                            {/* Concierge: the voice agent, introduced like a person at the desk */}
                            <TalkButton disabled={preview} className="cine-rise cine-glass group hidden w-[22rem] max-w-sm rounded-[22px] p-4 text-left sm:block" style={{ '--d': '1400ms' }}>
                                <span className="flex items-center gap-3">
                                    <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${glow} 35%, ${p.accent} 80%)` }}>
                                        <span className="cine-pulse absolute inset-0 rounded-full" />
                                        <Mic size={16} className="relative text-[#0a0908]" />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-[11px] uppercase tracking-[0.24em]" style={{ color: 'var(--mute)' }}>{t.concierge}</span>
                                        <span className="block truncate text-[15px] !font-semibold">{agent}</span>
                                    </span>
                                    <ArrowRight size={16} className="ml-auto shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5" />
                                </span>
                                <span className="mt-3 block text-[13px] leading-snug" style={{ color: 'var(--mute)' }}>{c.agent_nudge || t.askAnything}</span>
                                {c.hours?.[0] && (
                                    <span className="mt-3 flex items-start gap-2 border-t pt-3 text-[12px] leading-snug" style={{ borderColor: 'var(--glass-line)', color: 'var(--mute)' }}>
                                        <Clock size={13} className="mt-px shrink-0" />
                                        <span>{c.hours[0].days} · <span style={{ color: 'var(--ink)' }}>{c.hours[0].hours}</span></span>
                                    </span>
                                )}
                            </TalkButton>
                        </div>
                        <div className="relative mt-6 hidden items-center sm:flex">
                            <Index n={n++} total={scenes} label={brand} />
                            <span className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-[10px] uppercase tracking-[0.3em]" style={{ color: 'var(--mute)' }}>
                                {t.scroll} <span className="cine-cue relative h-8 w-px overflow-hidden" style={{ background: 'var(--glass-line)', color: 'var(--ink)' }} />
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* 02 Story */}
            {hasStory && (
                <section id="story" data-scene data-in="0" className="cine-scene" style={{ '--span': 1.5 }}>
                    <div className="cine-stage">
                        <Frame src={images.cine2} depth={depthFor(site, images.cine2)} accent={p.accent} />
                        <div className="absolute inset-0 hidden sm:block" style={{ background: 'linear-gradient(90deg, rgba(0,0,0,.86) 0%, rgba(0,0,0,.62) 40%, rgba(0,0,0,.12) 76%)' }} />
                        {/* Phones: the text runs the full width, so the whole frame dims */}
                        <div className="absolute inset-0 sm:hidden" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,.62) 50%, rgba(0,0,0,.82) 100%)' }} />
                        <div className="cine-shade" />
                        <div className="cine-copy relative mx-auto flex h-full min-h-[inherit] max-w-[1400px] flex-col justify-center gap-8 px-5 py-24 sm:px-10">
                            <Index n={n++} total={scenes} label={t.story} />
                            <div className="max-w-2xl">
                                {c.about_heading && <Kinetic as="h2" text={c.about_heading} className="text-[2.4rem] leading-[1.02] sm:text-[4.2rem]" style={{ fontFamily: type.family, ...type.heading }} />}
                                {c.about_body && c.about_body.split(/\n+/).slice(0, 2).map((para, i) => (
                                    <Reveal key={i} delay={200 + i * 120} as="p" className="mt-5 max-w-xl text-[15px] leading-relaxed sm:text-base" style={{ color: 'var(--mute)' }}>{para}</Reveal>
                                ))}
                            </div>
                            {c.highlights?.length > 0 && (
                                <div className="grid max-w-3xl gap-3 sm:grid-cols-3">
                                    {c.highlights.slice(0, 3).map((h, i) => (
                                        <Reveal key={i} delay={350 + i * 120} className="cine-glass rounded-2xl p-4">
                                            {/\d/.test(h.title || '')
                                                ? <CountUp as="p" text={h.title} className="text-[1.35rem] leading-tight" style={{ fontFamily: type.family, ...type.heading }} />
                                                : <p className="text-[1.15rem] leading-tight" style={{ fontFamily: type.family, ...type.heading }}>{h.title}</p>}
                                            {h.body && <p className="mt-2 text-[13px] leading-snug" style={{ color: 'var(--mute)' }}>{h.body}</p>}
                                        </Reveal>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* 03 The details: services */}
            {hasServices && (
                <section id="services" data-scene data-in="0" className="cine-scene" style={{ '--span': 1.5 }}>
                    <div className="cine-stage">
                        <Frame src={images.cine3} depth={depthFor(site, images.cine3)} accent={p.accent} />
                        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.62) 0%, rgba(0,0,0,.5) 40%, rgba(0,0,0,.86) 100%)' }} />
                        <div className="cine-shade" />
                        <div className="cine-copy relative mx-auto flex h-full min-h-[inherit] max-w-[1400px] flex-col justify-end gap-8 px-5 py-24 sm:px-10">
                            <div className="flex flex-wrap items-end justify-between gap-6">
                                <div className="max-w-xl">
                                    <Index n={n++} total={scenes} label={t.services} />
                                    <Kinetic as="h2" text={c.services_heading || t.services} className="mt-5 text-[2.4rem] leading-[1.02] sm:text-[4rem]" style={{ fontFamily: type.family, ...type.heading }} />
                                </div>
                                {c.services_intro && <Reveal as="p" delay={200} className="max-w-sm text-[15px] leading-relaxed" style={{ color: 'var(--mute)' }}>{c.services_intro}</Reveal>}
                            </div>
                            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {c.services.slice(0, 6).map((s, i) => (
                                    <Reveal as="li" key={i} delay={150 + i * 90} className="cine-glass flex gap-4 rounded-2xl p-5">
                                        <span className="num pt-0.5 text-[12px]" style={{ color: glow }}>{String(i + 1).padStart(2, '0')}</span>
                                        <span>
                                            <span className="block text-[1.15rem] leading-tight" style={{ fontFamily: type.family, ...type.heading }}>{s.name}</span>
                                            {s.description && <span className="mt-1.5 block text-[13px] leading-snug" style={{ color: 'var(--mute)' }}>{s.description}</span>}
                                        </span>
                                    </Reveal>
                                ))}
                            </ul>
                        </div>
                    </div>
                </section>
            )}

            {/* 04 The welcome: visit and book */}
            {hasVisit && (
                <section id="visit" data-scene data-in="0" className="cine-scene" style={{ '--span': 1.25 }}>
                    <div className="cine-stage">
                        <Frame src={images.cine4} depth={depthFor(site, images.cine4)} accent={p.accent} />
                        {/* Darkest behind the words (left); the glass card carries its own blur */}
                        <div className="absolute inset-0 hidden lg:block" style={{ background: 'linear-gradient(90deg, rgba(0,0,0,.82) 0%, rgba(0,0,0,.6) 45%, rgba(0,0,0,.38) 100%)' }} />
                        <div className="absolute inset-0 lg:hidden" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.74) 0%, rgba(0,0,0,.64) 50%, rgba(0,0,0,.84) 100%)' }} />
                        <div className="cine-shade" />
                        <div className="cine-copy relative mx-auto grid h-full min-h-[inherit] max-w-[1400px] items-center gap-10 px-5 py-24 sm:px-10 lg:grid-cols-[1.2fr_1fr]">
                            <div>
                                <Index n={n++} total={scenes} label={t.visit} />
                                <Display type={type} accent={glow} text={c.cta_heading || c.visit_heading || t.visit} className="mt-5 text-[2.6rem] leading-[1.02] sm:text-[4.6rem]" />
                                {c.cta_body && <Reveal as="p" delay={200} className="mt-5 max-w-lg text-[15px] leading-relaxed sm:text-base" style={{ color: 'var(--mute)' }}>{c.cta_body}</Reveal>}
                                <Reveal delay={320} className="mt-8 flex flex-wrap gap-2.5">
                                    <TalkButton disabled={preview} className={`${pill} bg-white px-6 py-3.5 text-[#0a0908] hover:bg-white/90`}><Mic size={16} /> {t.talkTo(agent)}</TalkButton>
                                    {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className={`${pill} cine-glass`}><MapPin size={16} /> {t.directions}</a>}
                                </Reveal>
                            </div>
                            <Reveal delay={250} className="cine-glass w-full max-w-md justify-self-end rounded-[22px] p-6">
                                {c.hours?.length > 0 && (
                                    <>
                                        <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.24em]" style={{ color: 'var(--mute)' }}><Clock size={13} /> {t.hours}</p>
                                        <dl className="mt-3 divide-y" style={{ borderColor: 'var(--glass-line)' }}>
                                            {c.hours.map((h, i) => (
                                                <div key={i} className="flex justify-between gap-4 py-2.5 text-[14px]" style={{ borderColor: 'var(--glass-line)' }}>
                                                    <dt style={{ color: 'var(--mute)' }}>{h.days}</dt>
                                                    <dd className="num text-right">{h.hours}</dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </>
                                )}
                                <div className={`space-y-3 text-[14px] ${c.hours?.length ? 'mt-5 border-t pt-5' : ''}`} style={{ borderColor: 'var(--glass-line)' }}>
                                    {c.address && <p className="flex gap-3"><MapPin size={15} className="mt-0.5 shrink-0 opacity-70" /> {c.address}</p>}
                                    {c.phone && <a href={tel || undefined} className="flex gap-3"><Phone size={15} className="mt-0.5 shrink-0 opacity-70" /> {c.phone}</a>}
                                    {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="flex gap-3"><MessageCircle size={15} className="mt-0.5 shrink-0 opacity-70" /> {whatsapp}</a>}
                                    {c.email && <a href={`mailto:${c.email}`} className="flex gap-3 break-all"><Mail size={15} className="mt-0.5 shrink-0 opacity-70" /> {c.email}</a>}
                                </div>
                            </Reveal>
                        </div>
                    </div>
                </section>
            )}

            {/* The chapters: one tall card per page */}
            {mainPages.length > 0 && (
                <section id="explore" className="relative z-10 py-20 sm:py-28" style={{ background: '#0a0908' }}>
                    <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
                        <Kinetic as="h2" text={t.explore} className="text-[2.4rem] leading-[1.02] sm:text-[4rem]" style={{ fontFamily: type.family, ...type.heading }} />
                    </div>
                    <ul className={`mx-auto mt-10 flex max-w-[1400px] snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:px-10 lg:grid lg:overflow-visible ${mainPages.length % 3 === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`} style={{ scrollbarWidth: 'none' }}>
                        {mainPages.map((pg, i) => {
                            const img = resolveImage(site, pg.image);
                            return (
                                <Reveal as="li" key={pg.slug} delay={80 + i * 90} className="w-[78%] shrink-0 snap-start sm:w-[46%] lg:w-auto">
                                    <a href={hrefFor(pg.slug)} className={`group relative block overflow-hidden rounded-[24px] ${mainPages.length % 3 === 0 ? 'aspect-[4/5] lg:aspect-[5/4]' : 'aspect-[4/5]'}`} style={{ border: '1px solid var(--glass-line)' }}>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        {img ? <img src={img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-[1.4s] ease-out group-hover:scale-[1.06]" /> : <span className="absolute inset-0" style={{ background: `radial-gradient(120% 90% at 70% 20%, ${p.accent}88, #0f0d0b 70%)` }} />}
                                        <span className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.15) 30%, rgba(0,0,0,.85) 100%)' }} />
                                        <span className="absolute inset-x-0 bottom-0 p-5">
                                            <span className="num text-[12px]" style={{ color: glow }}>{String(i + 1).padStart(2, '0')}</span>
                                            <span className="mt-2 block text-[1.7rem] leading-[1.05]" style={{ fontFamily: type.family, ...type.heading }}>{pg.nav || pg.title}</span>
                                            {pg.kicker && pg.kicker !== (pg.nav || pg.title) && <span className="mt-2 block text-[13px] leading-snug" style={{ color: 'var(--mute)' }}>{pg.kicker}</span>}
                                            <span className="mt-4 inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.22em]">{t.openPage} <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" /></span>
                                        </span>
                                    </a>
                                </Reveal>
                            );
                        })}
                    </ul>
                </section>
            )}

            {/* Questions, then the credits */}
            {c.faqs?.length > 0 && (
                <section id="faq" className="relative z-10 px-5 py-24 sm:px-10" style={{ background: '#0a0908' }}>
                    <div className="mx-auto grid max-w-[1400px] gap-10 lg:grid-cols-[1fr_1.4fr]">
                        <Kinetic as="h2" text={t.faqHeading} className="text-[2.2rem] leading-[1.05] sm:text-[3.4rem]" style={{ fontFamily: type.family, ...type.heading }} />
                        <div className="divide-y border-y" style={{ borderColor: 'var(--glass-line)' }}>
                            {c.faqs.map((f, i) => (
                                <details key={i} className="group py-5" style={{ borderColor: 'var(--glass-line)' }}>
                                    <summary className="flex cursor-pointer list-none justify-between gap-4 text-[16px]">
                                        {f.q}
                                        <span className="shrink-0 text-xl leading-none transition-transform group-open:rotate-45" style={{ color: glow }}>+</span>
                                    </summary>
                                    <p className="mt-3 text-[14px] leading-relaxed" style={{ color: 'var(--mute)' }}>{f.a}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>
            )}
            </>
            )}

            {/* Bottom padding keeps the floating talk button off the text */}
            <footer className="relative z-10 border-t px-5 pb-28 pt-10 sm:px-10" style={{ borderColor: 'var(--glass-line)', background: '#0a0908' }}>
                <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-4 text-[13px] sm:flex-row sm:items-end" style={{ color: 'var(--mute)' }}>
                    <div className="flex items-center gap-5">
                        <Logo src={logo} size={88} alt={brand} />
                        <p className="text-[clamp(2rem,6vw,4.5rem)] leading-none" style={{ fontFamily: type.family, ...type.big, color: 'var(--ink)' }}>{brand}</p>
                    </div>
                    <div className="sm:text-right">
                        {pages.length > 0 && (
                            <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 sm:justify-end">
                                {pages.map((pg) => <li key={pg.slug}><a href={hrefFor(pg.slug)} className="hover:text-white">{pg.nav || pg.title}</a></li>)}
                            </ul>
                        )}
                        {langs.length > 1 && <div className="mb-4 flex sm:justify-end"><LangSwitch langs={langs} lang={lang} hrefFor={langHref} t={t} /></div>}
                        {c.tagline && <p>{c.tagline}</p>}
                        <p className="mt-1">© {new Date().getFullYear()} {brand}. {t.rights}</p>
                    </div>
                </div>
            </footer>

            {!preview && <TalkWidget slug={slug} agentName={agent} businessName={brand} nudge={c.agent_nudge} lang={lang} quiet origin={links?.embedOrigin || ''} />}
        </div>
    );
}

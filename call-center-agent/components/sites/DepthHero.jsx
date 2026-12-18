'use client';
// ═══════════════════════════════════════════════════════════════════════════
// DEPTH HERO — fake-3D layered scene that moves with the scroll
// ═══════════════════════════════════════════════════════════════════════════
// Flat Nano Banana 3 pictures stacked at different depths: a soft background
// scene (far), a giant word, the main object standing in front of the word,
// floating cut-out props, and atmosphere planes. While the visitor scrolls
// through the hero, near layers move fast and far layers slowly, and the eye
// reads depth. Follows scroll-craft's hero-depth rules:
//  - layers load together behind a complete poster (no half-built scene),
//  - the main object keeps a contact shadow and scales from its base,
//  - typography sits between planes, a second beat lands mid-scroll,
//  - the scene exits as a framed card into the next section,
//  - pointer depth is subtle, desktop-only and paused offscreen,
//  - reduced motion gets a complete static composition with no extra scroll.
// Two CSS variables drive everything: --p (scroll 0 → 1) and --mx/--my
// (pointer −1 → 1). No 3D engine involved.
// ═══════════════════════════════════════════════════════════════════════════

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Mic, Phone, MessageCircle, ChevronDown } from 'lucide-react';
import { TalkButton } from '@/components/sites/TalkWidget';
import { LABELS } from '@/lib/sites/schema';

const HEADER_H = 64;

// Prop placement: depth 0 = far (small, blurred, slow) → 1 = near (big, fast).
const PROPS = [
    { slot: 'prop1', depth: 1.0, style: { left: '4%', top: '56%', width: 'clamp(110px, 17vw, 250px)' }, spin: 18, float: 7 },
    { slot: 'prop2', depth: 0.55, style: { right: '6%', top: '16%', width: 'clamp(84px, 12vw, 180px)' }, spin: -12, float: 9 },
    { slot: 'prop3', depth: 0.15, style: { left: '20%', top: '10%', width: 'clamp(56px, 7vw, 110px)' }, spin: 8, float: 11 },
];

function findScrollParent(el) {
    for (let node = el?.parentElement; node; node = node.parentElement) {
        const { overflowY } = getComputedStyle(node);
        if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
    }
    return null; // the window
}

// True once every layer image has loaded (or failed), or after 6 s. Tracked
// per set of URLs, so swapping a photo re-arms the poster until it loads.
function useLayersReady(urls) {
    const key = urls.join('|');
    const [doneKey, setDoneKey] = useState(null);
    useEffect(() => {
        if (!key) return undefined;
        const list = key.split('|');
        let left = list.length;
        let cancelled = false;
        const finish = () => { if (!cancelled) setDoneKey(key); };
        const timer = setTimeout(finish, 6000);
        list.forEach((src) => {
            const img = new Image();
            img.onload = img.onerror = () => { left -= 1; if (left <= 0) finish(); };
            img.src = src;
        });
        return () => { cancelled = true; clearTimeout(timer); };
    }, [key]);
    return !key || doneKey === key;
}

function useMedia(query) {
    return useSyncExternalStore(
        (onChange) => {
            const m = window.matchMedia(query);
            m.addEventListener('change', onChange);
            return () => m.removeEventListener('change', onChange);
        },
        () => window.matchMedia(query).matches,
        () => false,
    );
}

export default function DepthHero({ content, images, lang = 'en', tel, wa, preview = false, palette }) {
    const t = LABELS[lang] || LABELS.en;
    const c = content || {};
    const sectionRef = useRef(null);
    const stageRef = useRef(null);
    const [stageH, setStageH] = useState(null);
    const reduced = useMedia('(prefers-reduced-motion: reduce)');
    const layerUrls = ['scene', 'subject', ...PROPS.map((pr) => pr.slot)].map((s) => images[s]).filter(Boolean);
    const ready = useLayersReady(layerUrls);

    // Scroll progress (--p) and stage height.
    useEffect(() => {
        const section = sectionRef.current;
        const stage = stageRef.current;
        if (!section || !stage) return undefined;
        const scroller = findScrollParent(section);
        const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let frame = 0;

        const measure = () => {
            const viewH = scroller ? scroller.clientHeight : window.innerHeight;
            setStageH(Math.max(420, viewH - HEADER_H));
        };
        const update = () => {
            frame = 0;
            if (isReduced) return;
            const rect = section.getBoundingClientRect();
            const top = (scroller ? scroller.getBoundingClientRect().top : 0) + HEADER_H;
            const travel = section.offsetHeight - stage.offsetHeight;
            const p = travel > 0 ? Math.min(1, Math.max(0, (top - rect.top) / travel)) : 0;
            stage.style.setProperty('--p', p.toFixed(4));
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
        const onResize = () => { measure(); onScroll(); };

        measure();
        update();
        const target = scroller || window;
        target.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize);
        return () => {
            target.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onResize);
            if (frame) cancelAnimationFrame(frame);
        };
    }, []);

    // Pointer depth (--mx, --my): desktop pointers only, eased, and only
    // while the hero is on screen. Never captures or locks the cursor.
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return undefined;
        if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
        let tx = 0, ty = 0, x = 0, y = 0, raf = 0, onScreen = true;
        const loop = () => {
            raf = 0;
            x += (tx - x) * 0.08;
            y += (ty - y) * 0.08;
            stage.style.setProperty('--mx', x.toFixed(3));
            stage.style.setProperty('--my', y.toFixed(3));
            if (onScreen && (Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001)) raf = requestAnimationFrame(loop);
        };
        const onMove = (e) => {
            const r = stage.getBoundingClientRect();
            tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
            ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
            if (!raf && onScreen) raf = requestAnimationFrame(loop);
        };
        const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; });
        io.observe(stage);
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => {
            io.disconnect();
            window.removeEventListener('pointermove', onMove);
            if (raf) cancelAnimationFrame(raf);
        };
    }, []);

    const stageHeight = stageH ? `${stageH}px` : `calc(100svh - ${HEADER_H}px)`;
    const bigWord = (c.big_word || c.brand_name || '').toUpperCase();
    const secondBeat = c.tagline || c.highlights?.[0]?.title || '';
    const accent = palette?.accent || '#2F6B4F';
    const bg = palette?.bg || '#FBFAF7';
    const soft = palette?.accentSoft || '#E4EFE8';
    const layersIn = { opacity: ready ? 1 : 0, transition: 'opacity 700ms ease-out' };

    return (
        <section ref={sectionRef} id="top" className="relative" style={{ height: reduced ? stageHeight : `calc(${stageHeight} * 2.2)`, background: bg }}>
            <style>{`
                @keyframes depth-float { 0%, 100% { translate: 0 0; } 50% { translate: 0 -14px; } }
                .depth-float { animation: depth-float var(--float-s, 8s) ease-in-out infinite; }
                @media (prefers-reduced-motion: reduce) { .depth-float { animation: none; } }
            `}</style>
            <div
                ref={stageRef}
                className="sticky overflow-hidden"
                style={{ top: HEADER_H, height: stageHeight, '--p': 0, '--mx': 0, '--my': 0 }}
            >
                {/* Exit: in the last stretch of the scroll the whole scene
                    shrinks into a framed card and hands off to the page. */}
                <div
                    className="absolute inset-0 overflow-hidden will-change-transform"
                    style={{
                        background: `linear-gradient(180deg, ${soft} 0%, ${bg} 100%)`,
                        transform: 'scale(calc(1 - max(0, var(--p) - 0.8) * 0.45))',
                        borderRadius: 'calc(max(0, var(--p) - 0.8) * 160px)',
                    }}
                >
                    {/* Far: the background scene */}
                    {images.scene && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={images.scene}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover will-change-transform"
                            style={{
                                ...layersIn,
                                transform: 'translate3d(calc(var(--mx) * -6px), calc(var(--p) * 7% + var(--my) * -4px), 0) scale(calc(1.1 + var(--p) * 0.1))',
                                filter: 'saturate(0.92)',
                            }}
                        />
                    )}

                    {/* Rear atmosphere: a soft light behind the subject */}
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none"
                        style={{ background: `radial-gradient(60% 45% at 50% 62%, ${bg}AA 0%, ${bg}00 70%)`, transform: 'translate3d(0, calc(var(--p) * 4%), 0)' }}
                    />

                    {/* The giant word, behind the main object */}
                    {bigWord && (
                        <div
                            aria-hidden="true"
                            className="absolute inset-x-0 text-center leading-none select-none will-change-transform"
                            style={{
                                top: '13%',
                                fontSize: `clamp(64px, ${bigWord.length > 7 ? 15 : 20}vw, 320px)`,
                                fontWeight: 900,
                                letterSpacing: '-0.05em',
                                color: accent,
                                opacity: 'calc(0.92 - var(--p) * 0.55)',
                                transform: 'translate3d(calc(var(--mx) * -10px), calc(var(--p) * 30% + var(--my) * -6px), 0)',
                            }}
                        >
                            {bigWord}
                        </div>
                    )}

                    {/* Far and middle props sit behind the main object */}
                    {PROPS.filter((pr) => pr.depth < 0.8 && images[pr.slot]).map((pr) => (
                        <PropLayer key={pr.slot} pr={pr} src={images[pr.slot]} visible={ready} />
                    ))}

                    {/* Middle: the main object, grounded by a contact shadow and
                        scaled from its base so it never floats off the ground. */}
                    {images.subject && (
                        <div
                            className="absolute left-1/2 will-change-transform bottom-[30%] h-[58%] w-[70vw] sm:bottom-[6%] sm:h-[74%] sm:w-[46vw] max-w-[560px]"
                            style={{
                                ...layersIn,
                                transformOrigin: '50% 100%',
                                transform: 'translate3d(calc(-50% + var(--mx) * 12px), calc(var(--p) * -26% + var(--my) * 6px), 0) scale(calc(1 + var(--p) * 0.12))',
                            }}
                        >
                            <div aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 bottom-[2%] w-[60%] h-[7%] rounded-[50%]" style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,0.28), rgba(0,0,0,0))', filter: 'blur(6px)' }} />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={images.subject} alt="" className="relative w-full h-full object-contain object-bottom depth-float" style={{ '--float-s': '9s', filter: 'drop-shadow(0 30px 40px rgba(0,0,0,0.16))' }} />
                        </div>
                    )}

                    {/* Second beat: a new line lands mid-scroll, between the
                        subject and the near props. */}
                    {secondBeat && (
                        <div
                            aria-hidden="true"
                            className="absolute inset-x-0 px-6 text-center pointer-events-none"
                            style={{
                                top: '68%',
                                opacity: 'clamp(0, calc((var(--p) - 0.38) * 5), 1)',
                                transform: 'translate3d(0, calc((1 - clamp(0, (var(--p) - 0.38) * 5, 1)) * 40px), 0)',
                            }}
                        >
                            <p className="mx-auto max-w-3xl text-2xl sm:text-4xl !font-semibold !tracking-tight leading-tight" style={{ color: 'var(--ink)', textShadow: `0 2px 24px ${bg}` }}>
                                {secondBeat}
                            </p>
                        </div>
                    )}

                    {/* Near props fly past in front */}
                    {PROPS.filter((pr) => pr.depth >= 0.8 && images[pr.slot]).map((pr) => (
                        <PropLayer key={pr.slot} pr={pr} src={images[pr.slot]} visible={ready} />
                    ))}

                    {/* Front atmosphere: mist rising from the bottom edge */}
                    <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[38%] pointer-events-none"
                        style={{ background: `linear-gradient(180deg, ${bg}00 0%, ${bg}B3 55%, ${bg} 100%)`, transform: 'translate3d(0, calc(var(--p) * -6%), 0)' }}
                    />
                </div>

                {/* Text and calls to action (real HTML), fading out as the scene moves */}
                <div
                    className="absolute inset-x-0 bottom-0 px-5 sm:px-8 pb-8 sm:pb-12 will-change-transform"
                    style={{ opacity: 'calc(1 - var(--p) * 2.4)', transform: 'translate3d(0, calc(var(--p) * -40px), 0)', pointerEvents: 'auto' }}
                >
                    <div className="max-w-6xl mx-auto">
                        <div className="max-w-lg rounded-3xl p-5 sm:p-6 backdrop-blur-md" style={{ background: `${bg}D9` }}>
                            {c.hero_kicker && <p className="text-[11px] uppercase tracking-[0.2em] !font-semibold mb-2" style={{ color: accent }}>{c.hero_kicker}</p>}
                            <h1 className="text-2xl sm:text-4xl !font-semibold !tracking-tight leading-[1.08]" style={{ color: 'var(--ink)' }}>{c.hero_headline || c.brand_name}</h1>
                            {c.hero_lede && <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>{c.hero_lede}</p>}
                            <div className="mt-5 flex flex-wrap gap-2.5">
                                <TalkButton disabled={preview} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm !font-semibold text-white shadow-lg" style={{ background: accent }}>
                                    <Mic size={16} /> {c.cta_label || t.talk}
                                </TalkButton>
                                {wa && (
                                    <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm !font-semibold border" style={{ borderColor: 'var(--line)', background: 'var(--surface)', color: 'var(--ink)' }}>
                                        <MessageCircle size={16} style={{ color: '#1DA851' }} /> {t.whatsapp}
                                    </a>
                                )}
                                {tel && (
                                    <a href={tel} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm !font-semibold border" style={{ borderColor: 'var(--line)', background: 'var(--surface)', color: 'var(--ink)' }}>
                                        <Phone size={16} /> {t.call}
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {!reduced && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 hidden sm:flex flex-col items-center depth-float" style={{ color: 'var(--muted)', opacity: 'calc(0.8 - var(--p) * 3)', '--float-s': '3s' }}>
                        <ChevronDown size={16} />
                    </div>
                )}
            </div>
        </section>
    );
}

function PropLayer({ pr, src, visible }) {
    const blur = pr.depth < 0.3 ? 3 : pr.depth > 0.9 ? 1.2 : 0;
    const push = Math.round(4 + pr.depth * 22); // nearer props react more to the pointer
    return (
        <div
            className="absolute will-change-transform"
            style={{
                ...pr.style,
                opacity: visible ? 1 : 0,
                transition: 'opacity 700ms ease-out',
                transform: `translate3d(calc(var(--mx) * ${push}px), calc(var(--p) * ${-20 - pr.depth * 90}% + var(--my) * ${Math.round(push * 0.6)}px), 0) rotate(calc(var(--p) * ${pr.spin}deg))`,
            }}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="w-full h-auto depth-float" style={{ '--float-s': `${pr.float}s`, filter: `${blur ? `blur(${blur}px) ` : ''}drop-shadow(0 18px 24px rgba(0,0,0,0.16))` }} />
        </div>
    );
}

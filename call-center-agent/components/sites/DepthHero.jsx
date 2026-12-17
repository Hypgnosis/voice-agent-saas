'use client';
// ═══════════════════════════════════════════════════════════════════════════
// DEPTH HERO — fake-3D layered scene that moves with the scroll
// ═══════════════════════════════════════════════════════════════════════════
// Flat Nano Banana 3 pictures stacked at different depths: a soft background
// scene (far), a giant word, the main object standing in front of the word,
// and floating cut-out props. While the visitor scrolls through the hero,
// near layers move fast and far layers move slowly, and the eye reads depth.
// One CSS variable (--p, 0 → 1) drives every layer; no 3D engine involved.
// ═══════════════════════════════════════════════════════════════════════════

import { useEffect, useRef, useState } from 'react';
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

export default function DepthHero({ content, images, lang = 'en', tel, wa, preview = false, palette }) {
    const t = LABELS[lang] || LABELS.en;
    const c = content || {};
    const sectionRef = useRef(null);
    const stageRef = useRef(null);
    const [stageH, setStageH] = useState(null);

    useEffect(() => {
        const section = sectionRef.current;
        const stage = stageRef.current;
        if (!section || !stage) return undefined;
        const scroller = findScrollParent(section);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let frame = 0;

        const measure = () => {
            const viewH = scroller ? scroller.clientHeight : window.innerHeight;
            setStageH(Math.max(420, viewH - HEADER_H));
        };
        const update = () => {
            frame = 0;
            if (reduced) return;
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

    const stageHeight = stageH ? `${stageH}px` : `calc(100svh - ${HEADER_H}px)`;
    const bigWord = (c.big_word || c.brand_name || '').toUpperCase();
    const accent = palette?.accent || '#2F6B4F';
    const bg = palette?.bg || '#FBFAF7';

    return (
        <section ref={sectionRef} id="top" className="relative" style={{ height: `calc(${stageHeight} * 2.1)` }}>
            <style>{`
                @keyframes depth-float { 0%, 100% { translate: 0 0; } 50% { translate: 0 -14px; } }
                .depth-float { animation: depth-float var(--float-s, 8s) ease-in-out infinite; }
                @media (prefers-reduced-motion: reduce) { .depth-float { animation: none; } }
            `}</style>
            <div
                ref={stageRef}
                className="sticky overflow-hidden"
                style={{ top: HEADER_H, height: stageHeight, '--p': 0, background: `linear-gradient(180deg, ${palette?.accentSoft || '#E4EFE8'} 0%, ${bg} 100%)` }}
            >
                {/* Far: the background scene */}
                {images.scene && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={images.scene}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover will-change-transform"
                        style={{ transform: 'translate3d(0, calc(var(--p) * 7%), 0) scale(calc(1.1 + var(--p) * 0.1))', filter: 'saturate(0.92)' }}
                    />
                )}
                <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${bg}00 40%, ${bg}CC 88%, ${bg} 100%)` }} />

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
                            opacity: 'calc(0.92 - var(--p) * 0.5)',
                            transform: 'translate3d(0, calc(var(--p) * 30%), 0)',
                        }}
                    >
                        {bigWord}
                    </div>
                )}

                {/* Far and middle props sit behind the main object */}
                {PROPS.filter((pr) => pr.depth < 0.8 && images[pr.slot]).map((pr) => (
                    <PropLayer key={pr.slot} pr={pr} src={images[pr.slot]} />
                ))}

                {/* Middle: the main object, standing in front of the word */}
                {images.subject && (
                    <div
                        className="absolute left-1/2 will-change-transform bottom-[30%] h-[58%] w-[70vw] sm:bottom-[6%] sm:h-[74%] sm:w-[46vw] max-w-[560px]"
                        style={{ transform: 'translate3d(-50%, calc(var(--p) * -26%), 0) scale(calc(1 + var(--p) * 0.12))' }}
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={images.subject} alt="" className="w-full h-full object-contain depth-float" style={{ '--float-s': '9s', filter: 'drop-shadow(0 30px 40px rgba(0,0,0,0.18))' }} />
                    </div>
                )}

                {/* Near props fly past in front */}
                {PROPS.filter((pr) => pr.depth >= 0.8 && images[pr.slot]).map((pr) => (
                    <PropLayer key={pr.slot} pr={pr} src={images[pr.slot]} />
                ))}

                {/* Text and calls to action, fading out as the scene moves */}
                <div
                    className="absolute inset-x-0 bottom-0 px-5 sm:px-8 pb-8 sm:pb-12 will-change-transform"
                    style={{ opacity: 'calc(1 - var(--p) * 2.4)', transform: 'translate3d(0, calc(var(--p) * -40px), 0)' }}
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

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 hidden sm:flex flex-col items-center text-[10px] uppercase tracking-[0.25em] depth-float" style={{ color: 'var(--muted)', opacity: 'calc(0.8 - var(--p) * 3)', '--float-s': '3s' }}>
                    <ChevronDown size={16} />
                </div>
            </div>
        </section>
    );
}

function PropLayer({ pr, src }) {
    const blur = pr.depth < 0.3 ? 3 : pr.depth > 0.9 ? 1.2 : 0;
    return (
        <div
            className="absolute will-change-transform"
            style={{ ...pr.style, transform: `translate3d(0, calc(var(--p) * ${-20 - pr.depth * 90}%), 0) rotate(calc(var(--p) * ${pr.spin}deg))` }}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="w-full h-auto depth-float" style={{ '--float-s': `${pr.float}s`, filter: `${blur ? `blur(${blur}px) ` : ''}drop-shadow(0 18px 24px rgba(0,0,0,0.16))` }} />
        </div>
    );
}

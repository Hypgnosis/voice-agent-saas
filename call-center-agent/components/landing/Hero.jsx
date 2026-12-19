'use client';
// Hero. The orb sits inside a real 3D chrome crown, and the orb IS the demo:
// tap it to talk, or tap a question to chat without a microphone. While the
// visitor scrolls (and isn't talking), the camera flies into the orb.
//   planes: rear light · orb (canvas) · crown (three.js) · copy · actions
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { useScrollProgress, useReducedMotion, useMedia } from './scroll';
import { useCrownScene } from './crownScene';
import { Conversation, useDemo } from './Demo';

export default function Hero() {
    const { session, talk, open, origin, setHeroVisible, t } = useDemo();
    const h = t.hero;
    const sectionRef = useRef(null);
    const stageRef = useRef(null);
    const anchorRef = useRef(null);
    const zoomRef = useRef(null);
    const orbBoxRef = useRef(null);
    const canvasRef = useRef(null);
    const progressRef = useRef(0);
    const [ready, setReady] = useState(false);
    const reduced = useReducedMotion();
    const small = useMedia('(max-width: 767px)');
    const talking = open && origin === 'hero';

    const onProgress = useCallback((p) => { progressRef.current = p; }, []);
    useScrollProgress(sectionRef, { mode: 'pin', onProgress, fixed: reduced || talking ? 0 : null });
    const onReady = useCallback(() => setReady(true), []);
    useCrownScene({ stageRef, anchorRef, zoomRef, orbBoxRef, canvasRef, progressRef, levelRef: session.levelRef, reduced, onReady });

    useEffect(() => {
        const el = sectionRef.current;
        if (!el) return undefined;
        const io = new IntersectionObserver(([e]) => setHeroVisible(e.isIntersecting), { threshold: 0 });
        io.observe(el);
        return () => io.disconnect();
    }, [setHeroVisible]);

    // where the crown sits: centre of the anchor is the orb
    const place = talking
        ? small ? { left: '50%', top: '22%', width: '62vw' } : { left: '31%', top: '54%', width: 'min(40vw, 72vh)' }
        : small ? { left: '50%', top: '63%', width: '88vw' } : { left: '50%', top: '66.5%', width: 'min(50vw, 80vh)' };

    return (
        <section
            ref={sectionRef}
            id="top"
            className="relative"
            style={{ height: reduced ? '100svh' : small ? '150svh' : '170svh', '--p': 0 }}
        >
            <div ref={stageRef} className="sticky top-0 h-[100svh] overflow-hidden">
                <div style={{ opacity: 'calc(1 - clamp(0, (var(--p) - 0.8) * 5, 1))' }} className="absolute inset-0">
                    {/* rear light */}
                    <div
                        aria-hidden
                        className="absolute left-1/2 top-[62%] h-[95vh] w-[140vw] -translate-x-1/2 -translate-y-1/2 sm:w-[110vw]"
                        style={{ background: 'radial-gradient(closest-side, rgba(92,60,230,.22), rgba(92,60,230,.06) 55%, transparent 100%)' }}
                    />

                    {/* crown footprint; its centre is the orb */}
                    <div
                        ref={anchorRef}
                        className="absolute aspect-[86/54] transition-[left,top,width] duration-700 ease-[cubic-bezier(.23,1,.32,1)]"
                        style={{ ...place, transform: 'translate(-50%, -50%)' }}
                    >
                        <div ref={zoomRef} className="absolute inset-0 origin-center will-change-transform">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src="/brand/crown-poster.webp"
                                alt=""
                                aria-hidden
                                className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none transition-opacity duration-700"
                                style={{ width: 'calc(100% / 0.675)', transform: 'translate(-50%, -52.5%)', opacity: ready ? 0 : 1 }}
                                draggable={false}
                            />
                            <div ref={orbBoxRef} className="absolute left-1/2 top-1/2 aspect-square w-[38.2%] origin-center -translate-x-1/2 -translate-y-1/2">
                                <Orb levelRef={session.levelRef} label={h.orbLabel} />
                                <button
                                    type="button"
                                    onClick={() => talk({ voice: true, from: 'hero' })}
                                    aria-label={h.tap}
                                    className="group absolute left-1/2 top-1/2 h-[56%] w-[56%] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-offset-8"
                                >
                                    <span className="absolute inset-0 rounded-full ring-1 ring-white/0 transition-[box-shadow,transform] duration-300 group-hover:scale-[1.04] group-hover:ring-white/25" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* the chrome crown, in front of the orb */}
                    <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full opacity-0 transition-opacity duration-700" />

                    {/* copy: leaves first, and steps aside while talking */}
                    <div
                        className="relative z-20 mx-auto flex max-w-4xl flex-col items-center px-6 pt-[max(6rem,13vh)] text-center transition-opacity duration-500"
                        style={{
                            transform: 'translate3d(0, calc(var(--p) * -18vh), 0)',
                            opacity: talking ? 0 : 'clamp(0, calc(1 - var(--p) * 5.5), 1)',
                            pointerEvents: talking ? 'none' : undefined,
                        }}
                    >
                        <h1 className="display text-[2.55rem] leading-[1.0] text-ink sm:text-[clamp(3.1rem,min(6vw,9vh),5.25rem)]">
                            {h.h1a}<br />
                            {h.h1b} <em className="italic">{h.h1em}</em>
                        </h1>
                        <p className="mt-5 max-w-[33rem] text-[1rem] leading-relaxed text-ink-soft sm:text-[1.0625rem]">{h.lede}</p>
                    </div>

                    {/* second beat */}
                    <p
                        aria-hidden={talking}
                        className="display pointer-events-none absolute inset-x-0 top-[15vh] z-20 mx-auto max-w-3xl px-6 text-center text-[1.85rem] leading-[1.08] text-ink [text-shadow:0_2px_28px_rgba(8,8,11,.95),0_1px_2px_rgba(8,8,11,.9)] sm:text-[3rem]"
                        style={{ opacity: talking ? 0 : 'clamp(0, min(calc((var(--p) - 0.2) * 6), calc((0.52 - var(--p)) * 6)), 1)' }}
                    >
                        {h.second}
                    </p>

                    {/* actions: the orb, or a question with no microphone needed */}
                    <div
                        className="absolute inset-x-0 bottom-[max(1.25rem,3.5vh)] z-20 flex flex-wrap items-center justify-center gap-2 px-4 transition-opacity duration-500"
                        style={{ opacity: talking ? 0 : 'clamp(0, calc(1 - var(--p) * 4), 1)', pointerEvents: talking ? 'none' : undefined }}
                    >
                        <button type="button" onClick={() => talk({ voice: true, from: 'hero' })} className="btn btn-live">
                            <Mic size={16} /> {h.talk}
                        </button>
                        {h.chips.map((q) => (
                            <button key={q} type="button" onClick={() => talk({ text: q, from: 'hero' })} className="btn btn-secondary bg-canvas/60 backdrop-blur-md">
                                {q}
                            </button>
                        ))}
                    </div>

                    {/* the conversation, beside the crown (desktop) or under it (phone) */}
                    {talking && (
                        <div className="absolute inset-x-3 bottom-3 z-30 h-[56svh] md:inset-x-auto md:bottom-auto md:right-[max(1.5rem,6vw)] md:top-1/2 md:h-[min(600px,74vh)] md:w-[min(440px,40vw)] md:-translate-y-1/2">
                            <div className="panel flex h-full flex-col overflow-hidden bg-surface/95 backdrop-blur-xl animate-rise">
                                <Conversation autoFocus={!small && session.mode === 'text'} />
                            </div>
                        </div>
                    )}
                </div>
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-24 bg-gradient-to-t from-canvas to-transparent" />
            </div>
        </section>
    );
}

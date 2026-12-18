'use client';
// Hero: five planes that move at different rates as you scroll.
//   rear    dust + rear light            (slowest)
//   line    the silver voice line         (shares the orb's anchor)
//   subject the orb                       (rises and grows)
//   copy    headline, lede, actions       (leaves first)
//   front   transcript fragments + mist   (fastest, nearest)
// A second beat lands mid-scroll, then the mist hands over to the next act.
import { useCallback, useEffect, useRef } from 'react';
import { Mic, ArrowRight } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { useScrollProgress, useReducedMotion, useMedia } from './scroll';
import { wavePoints, toPath } from './voiceLine';

const FRAGMENTS = [
    { who: 'Caller', text: 'Can I come in Thursday?', cls: 'left-[6%] top-[52%] sm:left-[9%] sm:top-[50%]', depth: 1, blur: 0 },
    { who: 'Agent', text: 'Thursday at 10:30 is open.', cls: 'right-[5%] top-[60%] sm:right-[10%] sm:top-[57%]', depth: 0.7, blur: 0 },
    { who: 'Caller', text: '¿Hablan español?', cls: 'hidden sm:flex left-[15%] top-[74%]', depth: 1.35, blur: 1.2 },
    { who: 'Agent', text: 'Claro que sí.', cls: 'hidden sm:flex right-[16%] top-[80%]', depth: 1.6, blur: 2 },
];

export default function Hero({ onTalk }) {
    const sectionRef = useRef(null);
    const lineRef = useRef(null);
    const progressRef = useRef(0);
    const reduced = useReducedMotion();
    const small = useMedia('(max-width: 640px)');

    const onProgress = useCallback((p) => { progressRef.current = p; }, []);
    useScrollProgress(sectionRef, { mode: 'pin', onProgress, fixed: reduced ? 0 : null });

    // The voice line breathes while the hero is on screen, louder as you scroll.
    useEffect(() => {
        const path = lineRef.current;
        if (!path) return undefined;
        if (reduced) {
            path.setAttribute('d', toPath(wavePoints(0.6, 0.7)));
            return undefined;
        }
        let raf = 0;
        let visible = true;
        const t0 = performance.now();
        const tick = (now) => {
            const amp = 0.45 + 0.6 * Math.min(1, progressRef.current * 1.6);
            path.setAttribute('d', toPath(wavePoints(((now - t0) / 1000) * 2.4, amp)));
            if (visible) raf = requestAnimationFrame(tick);
        };
        const io = new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            cancelAnimationFrame(raf);
            if (visible) raf = requestAnimationFrame(tick);
        });
        io.observe(sectionRef.current);
        return () => { cancelAnimationFrame(raf); io.disconnect(); };
    }, [reduced]);

    return (
        <section
            ref={sectionRef}
            id="top"
            className="relative"
            style={{ height: reduced ? '100svh' : small ? '185svh' : '230svh', '--p': 0 }}
        >
            <div className="sticky top-0 h-[100svh] overflow-hidden">
                {/* rear: dust and the light behind the orb */}
                <div
                    aria-hidden
                    className="absolute inset-0"
                    style={{
                        transform: 'translate3d(0, calc(var(--p) * -40px), 0)',
                        backgroundImage:
                            'radial-gradient(1px 1px at 12% 22%, rgba(236,236,242,.5), transparent 60%),' +
                            'radial-gradient(1px 1px at 78% 14%, rgba(236,236,242,.35), transparent 60%),' +
                            'radial-gradient(1px 1px at 64% 38%, rgba(236,236,242,.28), transparent 60%),' +
                            'radial-gradient(1px 1px at 26% 70%, rgba(236,236,242,.3), transparent 60%),' +
                            'radial-gradient(1px 1px at 90% 66%, rgba(236,236,242,.4), transparent 60%),' +
                            'radial-gradient(1.5px 1.5px at 40% 12%, rgba(236,236,242,.45), transparent 60%),' +
                            'radial-gradient(1px 1px at 6% 88%, rgba(236,236,242,.3), transparent 60%),' +
                            'radial-gradient(1px 1px at 54% 92%, rgba(236,236,242,.25), transparent 60%)',
                    }}
                />
                <div
                    aria-hidden
                    className="absolute left-1/2 top-[64%] h-[90vh] w-[140vw] -translate-x-1/2 -translate-y-1/2 sm:top-[70%] sm:w-[110vw]"
                    style={{
                        background: 'radial-gradient(closest-side, rgba(92,60,230,.20), rgba(92,60,230,.06) 55%, transparent 100%)',
                        opacity: 'calc(0.75 + var(--p) * 0.5)',
                    }}
                />

                {/* line + subject share one anchor so the line always runs through the orb */}
                <div
                    className="absolute inset-x-0 top-[64%] sm:top-[74%]"
                    style={{ transform: 'translate3d(0, calc(var(--p) * -29vh), 0)' }}
                >
                    <svg aria-hidden viewBox="0 0 1000 600" preserveAspectRatio="none" className="absolute left-0 top-0 h-[34vh] w-full -translate-y-1/2">
                        <defs>
                            <linearGradient id="hero-silver" x1="0" x2="1" y1="0" y2="0">
                                <stop offset="0" stopColor="#d9dbe4" stopOpacity="0" />
                                <stop offset="0.2" stopColor="#d9dbe4" stopOpacity="0.55" />
                                <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.95" />
                                <stop offset="0.8" stopColor="#d9dbe4" stopOpacity="0.55" />
                                <stop offset="1" stopColor="#d9dbe4" stopOpacity="0" />
                            </linearGradient>
                        </defs>
                        <path ref={lineRef} d={toPath(wavePoints(0.6, 0.45))} fill="none" stroke="url(#hero-silver)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                    </svg>
                    <div
                        className="absolute left-1/2 top-0 w-[min(118vw,560px)] [--drift:0vw] sm:w-[min(64vh,700px)] sm:[--drift:20vw]"
                        style={{ transform: 'translate3d(calc(-50% + var(--p) * var(--drift)), -50%, 0) scale(calc(1 + var(--p) * 0.5))', transformOrigin: '50% 50%' }}
                    >
                        <Orb label="The Sovereign agent, a glowing violet sphere" />
                    </div>
                </div>

                {/* copy: leaves first */}
                <div
                    className="relative z-10 mx-auto flex max-w-5xl flex-col items-center px-6 pt-[max(6.5rem,15vh)] text-center sm:pt-[max(6rem,14vh)]"
                    style={{
                        transform: 'translate3d(0, calc(var(--p) * -22vh), 0)',
                        opacity: 'clamp(0, calc(1 - var(--p) * 2.6), 1)',
                    }}
                >
                    <h1 className="display text-[2.6rem] leading-[1.0] text-ink sm:text-[clamp(3.2rem,min(6.4vw,9.5vh),5.25rem)]">
                        The front desk<br />
                        that <em className="italic">never sleeps.</em>
                    </h1>
                    <p className="mt-5 max-w-[34rem] text-[1rem] leading-relaxed text-ink-soft sm:text-[1.0625rem]">
                        An AI receptionist that answers calls, WhatsApp and your website in English and Spanish, and books the appointment.
                    </p>
                    <div className="mt-7 flex items-center gap-3">
                        <button type="button" onClick={onTalk} className="btn btn-live btn-lg">
                            <Mic size={17} /> Talk to it
                        </button>
                        <a href="#demo" className="btn btn-secondary btn-lg">
                            Book a demo <ArrowRight size={16} />
                        </a>
                    </div>
                </div>

                {/* second beat */}
                <div
                    className="pointer-events-none absolute inset-x-0 bottom-[9%] z-10 px-6 text-center sm:inset-x-auto sm:bottom-auto sm:left-[max(2rem,calc(50vw-34rem))] sm:top-[34%] sm:max-w-[28rem] sm:px-0 sm:text-left"
                    style={{
                        opacity: 'clamp(0, min(calc((var(--p) - 0.36) * 5), calc((0.94 - var(--p)) * 6)), 1)',
                        transform: 'translate3d(0, calc((0.5 - var(--p)) * 60px), 0)',
                    }}
                >
                    <p className="display text-[1.75rem] leading-[1.08] text-ink sm:text-[3rem]">
                        One voice for your phone, WhatsApp and website.
                    </p>
                </div>

                {/* front: fragments of a conversation, nearest and fastest */}
                {FRAGMENTS.map((f) => (
                    <div
                        key={f.text}
                        aria-hidden
                        className={`absolute z-20 flex items-center gap-2 rounded-full border border-line-strong bg-[rgba(14,14,19,.72)] py-1.5 pl-1.5 pr-3.5 text-[13px] text-ink shadow-[0_12px_30px_-12px_rgba(0,0,0,.9)] backdrop-blur-md ${f.cls}`}
                        style={{
                            transform: `translate3d(0, calc(var(--p) * ${-46 * f.depth}vh), 0)`,
                            filter: f.blur ? `blur(${f.blur}px)` : undefined,
                            opacity: 'clamp(0, calc(1 - var(--p) * 2.2), 1)',
                        }}
                    >
                        <span className={`grid h-6 place-items-center rounded-full px-2 text-[10px] font-semibold uppercase tracking-wider ${f.who === 'Agent' ? 'bg-violet/20 text-violet' : 'bg-white/8 text-ink-soft'}`}>
                            {f.who}
                        </span>
                        {f.text}
                    </div>
                ))}

                {/* mist: hands the stage to the next act */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[55%]"
                    style={{
                        background: 'linear-gradient(to top, #08080b 18%, rgba(8,8,11,.85) 45%, transparent)',
                        opacity: 'clamp(0, calc((var(--p) - 0.72) * 4), 1)',
                    }}
                />
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-28 bg-gradient-to-t from-canvas to-transparent" />
            </div>
        </section>
    );
}

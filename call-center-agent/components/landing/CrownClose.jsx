'use client';
// The signature move. The silver voice line from the hero comes back, and the
// reader's scroll folds it, left to right, into the crown from the logo. The
// orb docks in the centre and the page resolves on one action.
import { useCallback, useRef } from 'react';
import { ArrowRight, Mic } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { useDemo } from './Demo';
import { useScrollProgress, useReducedMotion } from './scroll';
import { BOX, ORB, morphPath, wavePoints } from './voiceLine';

const WAVE = wavePoints(1.1, 0.8);
const ease = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

export default function CrownClose({ t }) {
    const { talk } = useDemo();
    const cl = t.close;
    const ref = useRef(null);
    const pathRef = useRef(null);
    const shineRef = useRef(null);
    const reduced = useReducedMotion();

    const onProgress = useCallback((p) => {
        const k = Math.max(0, Math.min(1, (p - 0.04) / 0.66));
        const d = morphPath(WAVE, k);
        pathRef.current?.setAttribute('d', d);
        shineRef.current?.setAttribute('d', d);
        const w = (1.6 + 2.6 * ease(k)).toFixed(2);
        pathRef.current?.setAttribute('stroke-width', w);
    }, []);
    useScrollProgress(ref, { mode: 'pin', onProgress, fixed: reduced ? 1 : null });

    const dock = 'clamp(0, calc((var(--p) - 0.5) * 3.4), 1)';
    const resolve = 'clamp(0, calc((var(--p) - 0.66) * 4.5), 1)';

    return (
        <section ref={ref} aria-label="Reysponde" className="relative" style={{ height: reduced ? 'auto' : '190svh', '--p': 0 }}>
            <div className={`${reduced ? 'py-24' : 'sticky top-0 h-[100svh] pt-16'} flex flex-col items-center justify-center overflow-hidden px-5`}>
                <div
                    className="pointer-events-none absolute left-1/2 top-1/2 h-[80vh] w-[120vw] -translate-x-1/2 -translate-y-1/2"
                    style={{ background: 'radial-gradient(closest-side, rgba(92,60,230,.16), transparent)', opacity: dock }}
                />

                <h2
                    className="display relative z-10 max-w-3xl text-center text-[2.1rem] leading-[1.04] text-ink sm:text-[3.6rem]"
                    style={{ opacity: resolve, transform: `translate3d(0, calc((1 - ${resolve}) * 24px), 0)` }}
                >
                    {cl.h2a} <span className="italic">{cl.h2em}</span>
                </h2>

                {/* the line, then the crown */}
                <div className="relative mt-2 w-full max-w-[min(900px,calc((100svh-300px)*1.6))]" style={{ aspectRatio: `${BOX.w} / ${BOX.h}` }}>
                    <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
                        <defs>
                            <linearGradient id="crown-silver" x1="0" x2="0" y1="0" y2="1">
                                <stop offset="0" stopColor="#ffffff" />
                                <stop offset="0.55" stopColor="#d4d7e2" />
                                <stop offset="1" stopColor="#8c91a6" />
                            </linearGradient>
                        </defs>
                        <path ref={pathRef} d={morphPath(WAVE, reduced ? 1 : 0)} fill="none" stroke="url(#crown-silver)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                        <path ref={shineRef} d={morphPath(WAVE, reduced ? 1 : 0)} fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="0.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke" transform="translate(0 -1)" />
                        <circle
                            cx={ORB.x}
                            cy={ORB.y}
                            r={ORB.r + 20}
                            fill="none"
                            stroke="url(#crown-silver)"
                            strokeWidth="3.2"
                            vectorEffect="non-scaling-stroke"
                            pathLength="1"
                            style={{ strokeDasharray: 1, strokeDashoffset: `calc(1 - ${dock})`, transform: 'rotate(90deg)', transformOrigin: `${ORB.x}px ${ORB.y}px` }}
                        />
                    </svg>
                    <div
                        className="absolute"
                        style={{
                            left: `${(ORB.x / BOX.w) * 100}%`,
                            top: `${(ORB.y / BOX.h) * 100}%`,
                            width: `${((ORB.r * 2) / BOX.w / 0.56) * 100}%`,
                            transform: `translate(-50%, -50%) scale(calc(0.6 + ${dock} * 0.4))`,
                            opacity: dock,
                        }}
                    >
                        <Orb follow={false} level={0.25} />
                    </div>
                </div>

                <div
                    className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-3"
                    style={{ opacity: resolve, transform: `translate3d(0, calc((1 - ${resolve}) * 16px), 0)` }}
                >
                    <a href="#demo" className="btn btn-primary btn-lg">{cl.demo} <ArrowRight size={16} /></a>
                    <button type="button" onClick={() => talk({ voice: true, from: 'dock' })} className="btn btn-secondary btn-lg"><Mic size={16} /> {cl.talk}</button>
                </div>
            </div>
        </section>
    );
}

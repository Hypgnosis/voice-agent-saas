'use client';
// Tension, kept quiet on purpose: a phone rings three times after closing,
// the line goes flat, and the caller moves on. The silence after it is
// authored; the next act answers the same call.
import { useRef } from 'react';
import { PhoneOff } from 'lucide-react';
import { Kinetic, Reveal } from '@/components/sites/Motion';
import { useScrollProgress } from './scroll';

// Three rings, then nothing.
const RING = (() => {
    let d = 'M0 60';
    const bursts = [[40, 150], [210, 320], [380, 490]];
    for (const [a, b] of bursts) {
        d += ` L${a} 60`;
        for (let k = 0, x = a; x < b; k++, x += 6) {
            const amp = Math.sin((Math.PI * (x - a)) / (b - a)) * 46;
            d += ` L${x + 3} ${(60 - amp * (k % 2 ? 1 : -1)).toFixed(1)}`;
        }
        d += ` L${b} 60`;
    }
    return d + ' L1000 60';
})();

export default function MissedCall() {
    const ref = useRef(null);
    useScrollProgress(ref, { mode: 'pass' });

    return (
        <section ref={ref} className="relative mx-auto max-w-6xl px-6 pb-[22vh] pt-[18vh] sm:px-10" style={{ '--p': 0 }}>
            <div className="grid items-center gap-14 lg:grid-cols-12">
                <div className="lg:col-span-6">
                    <Reveal className="flex items-center gap-3 text-ink-mute">
                        <span className="font-mono text-sm num">9:47 PM</span>
                        <span className="h-px w-10 bg-line-strong" />
                        <span className="inline-flex items-center gap-1.5 text-sm"><PhoneOff size={14} /> Incoming call</span>
                    </Reveal>
                    <Kinetic as="h2" text="The phone rings after closing." className="display mt-6 text-[2.5rem] leading-[1.04] text-ink sm:text-[4rem]" />
                    <Reveal delay={120}>
                        <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
                            Nobody picks up. The caller hangs up before the voicemail beep and tries the next name on the list.
                        </p>
                    </Reveal>
                </div>
                <div className="lg:col-span-6" aria-hidden>
                    <svg viewBox="0 0 1000 120" className="w-full overflow-visible">
                        <path
                            d={RING}
                            pathLength="1"
                            fill="none"
                            stroke="#d9dbe4"
                            strokeWidth="2"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                            style={{ strokeDasharray: 1, strokeDashoffset: 'calc(1 - clamp(0, (var(--p) - 0.18) * 2.6, 1))' }}
                        />
                    </svg>
                    <div className="relative mt-4 h-4 font-mono text-xs text-ink-mute num">
                        {[9.5, 26.5, 43.5].map((x) => <span key={x} className="absolute -translate-x-1/2" style={{ left: `${x}%` }}>ring</span>)}
                        <span className="absolute right-0" style={{ opacity: 'clamp(0, calc((var(--p) - 0.42) * 6), 1)' }}>no answer</span>
                    </div>
                </div>
            </div>
        </section>
    );
}

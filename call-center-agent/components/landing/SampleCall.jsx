'use client';
// The peak. The same call, one minute later, played by the reader's scroll:
// the orb speaks when the agent speaks, the transcript writes itself, the
// caller switches to Spanish and the agent follows, and the booking lands.
// A labelled sample; the names are fictional.
import { useCallback, useMemo, useRef, useState } from 'react';
import { CalendarCheck2, Languages, PhoneCall } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { useScrollProgress, useReducedMotion } from './scroll';

const LINES = [
    { who: 'agent', text: 'Good evening, Lumen Dental. This is Mia. How can I help?' },
    { who: 'caller', text: 'Hi. My mom chipped a tooth. Can someone see her this week?' },
    { who: 'agent', text: "I'm sorry to hear that. Dr. Ortega has Thursday at 10:30 or Friday at 4. Which is better for her?" },
    { who: 'caller', text: 'Thursday, please. Ah, ¿puedo seguir en español?', switchTo: 'Spanish' },
    { who: 'agent', text: '¡Claro que sí! ¿Me da el nombre de su mamá?' },
    { who: 'caller', text: 'Rosa Méndez.' },
    { who: 'agent', text: 'Listo: Rosa Méndez, jueves a las 10:30 con el Dr. Ortega. La esperamos.' },
];
const WORDS = LINES.map((l) => l.text.split(' '));
const TOTAL = WORDS.reduce((n, w) => n + w.length, 0);
const OFFSETS = WORDS.map((_, i) => WORDS.slice(0, i).reduce((n, w) => n + w.length, 0));
const START = 0.04;
const END = 0.86; // the rest of the span is the booking landing and holding

export default function SampleCall() {
    const ref = useRef(null);
    const levelRef = useRef(0.1);
    const timerRef = useRef(null);
    const reduced = useReducedMotion();
    const [head, setHead] = useState(reduced ? TOTAL : 0);
    const [booked, setBooked] = useState(reduced);

    const onProgress = useCallback((p) => {
        const k = Math.max(0, Math.min(1, (p - START) / (END - START)));
        const words = Math.round(k * TOTAL);
        setHead(words);
        setBooked(p > END + 0.02);
        // Which line is "speaking" right now?
        let left = words;
        let speaking = null;
        for (let i = 0; i < LINES.length; i++) {
            if (left <= WORDS[i].length) { speaking = left > 0 && left < WORDS[i].length ? LINES[i].who : null; break; }
            left -= WORDS[i].length;
        }
        levelRef.current = speaking === 'agent' ? 0.55 + 0.4 * Math.abs(Math.sin(p * 520)) : speaking === 'caller' ? 0.08 : 0.18;
        if (timerRef.current) {
            const s = Math.round(k * 64);
            timerRef.current.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        }
    }, []);
    useScrollProgress(ref, { mode: 'pin', onProgress, fixed: reduced ? 1 : null });

    const shown = useMemo(() => LINES.map((l, i) => {
        const n = Math.max(0, Math.min(WORDS[i].length, head - OFFSETS[i]));
        return { ...l, n, done: n === WORDS[i].length };
    }), [head]);

    return (
        <section ref={ref} aria-label="A sample call" className="relative" style={{ height: reduced ? 'auto' : '380svh', '--p': 0 }}>
            <div className={`${reduced ? '' : 'sticky top-0 h-[100svh]'} overflow-hidden`}>
                <div className="mx-auto grid h-full max-w-6xl grid-rows-[auto_1fr] gap-6 px-5 pb-6 pt-20 sm:px-10 lg:grid-cols-12 lg:grid-rows-1 lg:items-center lg:gap-12 lg:py-0">
                    {/* left: the agent */}
                    <div className="flex items-center gap-5 lg:col-span-5 lg:block">
                        <div className="w-[34vw] max-w-[170px] shrink-0 sm:max-w-[200px] lg:mx-0 lg:w-[min(46vh,420px)] lg:max-w-none lg:-translate-x-[8%]">
                            <Orb levelRef={levelRef} follow={false} />
                        </div>
                        <div className="lg:mt-2">
                            <p className="chip mb-3 lg:mb-5"><span className="dot bg-violet" /> Sample conversation</p>
                            <h2 className="display text-[1.7rem] leading-[1.05] text-ink sm:text-[2.2rem] lg:text-[3.4rem]">
                                9:48 PM. <span className="italic">This time, someone answers.</span>
                            </h2>
                            <p className="mt-3 hidden max-w-sm text-ink-soft lg:block">The same caller, one minute later. Lumen Dental and everyone in this call are fictional.</p>
                        </div>
                    </div>

                    {/* right: the live transcript */}
                    <div className={`panel flex min-h-0 flex-col overflow-hidden lg:col-span-7 ${reduced ? '' : 'lg:h-[72vh]'}`}>
                        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                            <div className="flex items-center gap-2.5 text-sm text-ink">
                                <span className="grid h-7 w-7 place-items-center rounded-full bg-ok/12 text-ok"><PhoneCall size={14} /></span>
                                Lumen Dental, after hours
                            </div>
                            <span ref={timerRef} className="font-mono text-xs text-ink-mute num">{reduced ? '1:04' : '0:00'}</span>
                        </div>
                        <div className="flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden px-4 py-5 sm:px-6" style={reduced ? undefined : { maskImage: 'linear-gradient(to bottom, transparent, #000 56px)', WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 56px)' }}>
                            {shown.map((l, i) => (l.n > 0 || reduced) && (
                                <div key={i} className="flex flex-col gap-3">
                                    {l.switchTo && l.done && (
                                        <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[11px] text-ink-soft animate-fade">
                                            <Languages size={12} /> Caller switched to {l.switchTo}. The agent followed.
                                        </p>
                                    )}
                                    <div className={`flex ${l.who === 'agent' ? 'justify-start' : 'justify-end'}`}>
                                        <p
                                            className={`max-w-[86%] rounded-2xl px-4 py-2.5 text-[0.95rem] leading-relaxed sm:max-w-[78%] ${
                                                l.who === 'agent'
                                                    ? 'rounded-tl-md border border-violet/25 bg-violet/[0.09] text-ink'
                                                    : 'rounded-tr-md bg-white/[0.06] text-ink-soft'
                                            }`}
                                        >
                                            <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                                                {l.who === 'agent' ? 'Mia · AI receptionist' : 'Caller'}
                                            </span>
                                            {WORDS[i].map((w, j) => (
                                                <span key={j} style={{ opacity: j < l.n || reduced ? 1 : 0, transition: 'opacity 120ms ease-out' }}>{w}{j < WORDS[i].length - 1 ? ' ' : ''}</span>
                                            ))}
                                        </p>
                                    </div>
                                </div>
                            ))}

                            <div
                                className="mt-2 rounded-2xl border border-line-strong bg-[linear-gradient(180deg,rgba(94,230,160,.08),rgba(94,230,160,.02))] p-4"
                                style={{
                                    opacity: booked ? 1 : 0,
                                    transform: booked ? 'none' : 'translate3d(0, 16px, 0) scale(.98)',
                                    transition: 'opacity 380ms cubic-bezier(.23,1,.32,1), transform 520ms cubic-bezier(.23,1,.32,1)',
                                }}
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-ok/15 text-ok"><CalendarCheck2 size={18} /></span>
                                        <div>
                                            <p className="text-sm font-semibold text-ink">Appointment booked</p>
                                            <p className="text-sm text-ink-soft">Rosa Méndez · Thursday 10:30 · Dr. Ortega</p>
                                        </div>
                                    </div>
                                    <span className="chip hidden sm:inline-flex">Saved to Cal.com</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

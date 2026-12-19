'use client';
// The peak: the same customer, one minute later, and this time someone
// answers. It plays on its own when it comes into view (text, at speaking
// pace); "Play with sound" plays the real two-voice recording in sync, and
// the orb follows whoever is talking. A labelled sample; names are fictional.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck2, Languages, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { useReducedMotion } from './scroll';

export default function SampleCall({ t }) {
    const c = t.call;
    const { starts, total } = c.timing;
    const words = useMemo(() => c.lines.map((l) => l.text.split(' ')), [c.lines]);
    const reduced = useReducedMotion();

    const ref = useRef(null);
    const audioRef = useRef(null);
    const levelRef = useRef(0.12);
    const clockRef = useRef(0);
    const rafRef = useRef(0);
    const analyserRef = useRef(null);
    const audioCtxRef = useRef(null);
    const startedRef = useRef(false);
    const [clock, setClock] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [sound, setSound] = useState(false);

    const end = (i) => (i + 1 < starts.length ? starts[i + 1] - 0.25 : total - 0.2);
    const speakerAt = (time) => {
        for (let i = starts.length - 1; i >= 0; i--) if (time >= starts[i]) return time <= end(i) ? c.lines[i].who : null;
        return null;
    };

    const stopLoop = () => cancelAnimationFrame(rafRef.current);
    const loop = useCallback((silentFrom) => {
        stopLoop();
        const t0 = performance.now();
        const buf = new Uint8Array(256);
        const tick = (now) => {
            const audio = audioRef.current;
            let time;
            if (silentFrom == null && audio) time = audio.currentTime;
            else time = silentFrom + (now - t0) / 1000;
            clockRef.current = time;
            setClock(time);
            const who = speakerAt(time);
            if (analyserRef.current && silentFrom == null) {
                analyserRef.current.getByteTimeDomainData(buf);
                let sum = 0;
                for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
                const rms = Math.sqrt(sum / buf.length) * 5;
                levelRef.current = who === 'agent' ? Math.min(1, 0.15 + rms) : 0.12 + Math.min(0.25, rms * 0.3);
            } else {
                levelRef.current = who === 'agent' ? 0.5 + 0.35 * Math.abs(Math.sin(time * 17)) : who ? 0.1 : 0.16;
            }
            if (time >= total) {
                clockRef.current = total;
                setClock(total);
                setPlaying(false);
                levelRef.current = 0.16;
                return;
            }
            rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [total]);

    const playSilent = useCallback((from = 0) => {
        audioRef.current?.pause();
        setSound(false);
        setPlaying(true);
        loop(from);
    }, [loop]);

    // Plays by itself the first time it's mostly on screen.
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        if (reduced) return undefined;
        const io = new IntersectionObserver(([e]) => {
            if (e.isIntersecting && !startedRef.current) {
                startedRef.current = true;
                playSilent(0);
            }
        }, { threshold: 0.45 });
        io.observe(el);
        return () => { io.disconnect(); stopLoop(); };
    }, [reduced, playSilent]);

    const playWithSound = async () => {
        const audio = audioRef.current;
        if (!audio) return;
        try {
            if (!analyserRef.current) {
                const AC = window.AudioContext || window.webkitAudioContext;
                const ctx = new AC();
                const src = ctx.createMediaElementSource(audio);
                const an = ctx.createAnalyser();
                an.fftSize = 512;
                src.connect(an);
                an.connect(ctx.destination);
                analyserRef.current = an;
                audioCtxRef.current = ctx;
            }
            await audioCtxRef.current?.resume();
            const from = clockRef.current >= total - 0.3 || clockRef.current < 0.05 ? 0 : clockRef.current;
            audio.currentTime = from;
            await audio.play();
            startedRef.current = true;
            setSound(true);
            setPlaying(true);
            loop(null);
        } catch (e) {
            console.warn('sample audio failed', e);
            playSilent(clockRef.current);
        }
    };

    const pause = () => {
        audioRef.current?.pause();
        stopLoop();
        setPlaying(false);
        levelRef.current = 0.14;
    };

    const shownClock = reduced && !playing && clock === 0 ? total : clock;
    const finished = shownClock >= total - 0.3;
    const booked = shownClock >= starts[starts.length - 1] + 1.2;
    const timer = Math.min(64, Math.round((shownClock / total) * 64));

    return (
        <section ref={ref} aria-label={c.chip} className="relative mx-auto max-w-6xl px-5 py-[12vh] sm:px-10">
            <div aria-hidden className="pointer-events-none absolute left-[12%] top-1/2 h-[70%] w-[60%] -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(92,60,230,.12),transparent)]" />
            <audio ref={audioRef} src={c.audio} preload="none" onEnded={() => setPlaying(false)} />
            <div className="relative grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="flex items-center gap-5 lg:col-span-5 lg:block">
                    <div className="w-[30vw] max-w-[150px] shrink-0 sm:max-w-[190px] lg:w-[min(42vh,380px)] lg:max-w-none lg:-translate-x-[8%]">
                        <Orb levelRef={levelRef} follow={false} />
                    </div>
                    <div className="lg:mt-2">
                        <p className="chip mb-3 lg:mb-5"><span className="dot bg-violet" /> {c.chip}</p>
                        <h2 className="display text-[1.7rem] leading-[1.05] text-ink sm:text-[2.2rem] lg:text-[3.2rem]">
                            {c.h2a} <span className="italic">{c.h2em}</span>
                        </h2>
                        <p className="mt-3 hidden max-w-sm text-ink-soft lg:block">{c.sub}</p>
                    </div>
                </div>

                <div className="panel flex h-[66svh] max-h-[620px] min-h-[460px] flex-col overflow-hidden lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-ink">{c.header}</p>
                            <p className="font-mono text-[11px] text-ink-mute num">{`${Math.floor(timer / 60)}:${String(timer % 60).padStart(2, '0')}`}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                            {playing ? (
                                <button type="button" onClick={pause} className="btn btn-secondary btn-sm"><Pause size={14} /> {c.pause}</button>
                            ) : finished ? (
                                <button type="button" onClick={() => (sound ? playWithSound() : playSilent(0))} className="btn btn-secondary btn-sm"><RotateCcw size={14} /> {c.replay}</button>
                            ) : (
                                <button type="button" onClick={() => playSilent(clockRef.current)} className="btn btn-ghost btn-sm btn-icon" aria-label={c.replay}><Play size={14} /></button>
                            )}
                            {!sound && (
                                <button type="button" onClick={playWithSound} className="btn btn-live btn-sm"><Volume2 size={14} /> {c.play}</button>
                            )}
                        </div>
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden px-4 py-5 sm:px-6" style={{ maskImage: 'linear-gradient(to bottom, transparent, #000 48px)', WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 48px)' }}>
                        {c.lines.map((l, i) => {
                            if (shownClock < starts[i]) return null;
                            const span = Math.max(0.4, end(i) - starts[i]);
                            const k = Math.min(1, (shownClock - starts[i]) / span);
                            const n = Math.ceil(k * words[i].length);
                            return (
                                <div key={i} className="flex flex-col gap-3">
                                    {l.switchNote && k >= 1 && (
                                        <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[11px] text-ink-soft animate-fade">
                                            <Languages size={12} /> {l.switchNote}
                                        </p>
                                    )}
                                    <div className={`flex ${l.who === 'agent' ? 'justify-start' : 'justify-end'} animate-rise`}>
                                        <p className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-[0.95rem] leading-relaxed sm:max-w-[80%] ${l.who === 'agent' ? 'rounded-tl-md border border-violet/25 bg-violet/[0.09] text-ink' : 'rounded-tr-md bg-white/[0.06] text-ink-soft'}`}>
                                            <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">{l.who === 'agent' ? c.agent : c.caller}</span>
                                            {words[i].map((w, j) => (
                                                <span key={j} style={{ opacity: j < n ? 1 : 0, transition: 'opacity 140ms ease-out' }}>{w}{j < words[i].length - 1 ? ' ' : ''}</span>
                                            ))}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                        {booked && (
                            <div className="mt-1 rounded-2xl border border-line-strong bg-[linear-gradient(180deg,rgba(94,230,160,.08),rgba(94,230,160,.02))] p-4 animate-rise">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-ok/15 text-ok"><CalendarCheck2 size={18} /></span>
                                        <div>
                                            <p className="text-sm font-semibold text-ink">{c.booked}</p>
                                            <p className="text-sm text-ink-soft">{c.bookedDetail}</p>
                                        </div>
                                    </div>
                                    <span className="chip hidden sm:inline-flex">{c.saved}</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <p className="relative mt-4 text-sm text-ink-mute lg:hidden">{c.sub}</p>
        </section>
    );
}

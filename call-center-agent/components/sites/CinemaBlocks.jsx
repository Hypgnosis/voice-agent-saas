'use client';
// ═══════════════════════════════════════════════════════════════════════════
// CINEMATIC BLOCKS — the content blocks of a Cinematic site's extra pages
// (lib/sites/pages.js): cards, stages, protocols, videos, a scenario trainer,
// a pause timer, a breathing pacer, quotes, long text and calls to action.
// All on the template's dark film palette, all keyboard- and screen-reader-
// friendly, and none of them renders markup from the content.
// ═══════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronDown, CreditCard, MessageCircle, Mic, Phone, Play, RotateCcw, Send, X } from 'lucide-react';
import { TalkButton } from '@/components/sites/TalkWidget';
import { Kinetic, Reveal } from '@/components/sites/Motion';
import { resolveImage, siteHref } from '@/lib/sites/pages';

const paragraphs = (text) => String(text || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);

function Shell({ id, children, tight = false }) {
    return (
        <section id={id} className={`relative px-5 sm:px-10 ${tight ? 'py-12 sm:py-16' : 'py-16 sm:py-24'}`}>
            <div className="mx-auto max-w-[1400px]">{children}</div>
        </section>
    );
}

function Heading({ kicker, heading, intro, ctx, center = false }) {
    if (!kicker && !heading && !intro) return null;
    return (
        <div className={`mb-10 max-w-3xl ${center ? 'mx-auto text-center' : ''}`}>
            {kicker && <p className="mb-4 text-[11px] uppercase tracking-[0.28em]" style={{ color: ctx.glow }}>{kicker}</p>}
            {heading && <Kinetic as="h2" text={heading} className="text-[2.1rem] leading-[1.04] sm:text-[3.4rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }} />}
            {intro && <Reveal as="p" delay={150} className="mt-5 text-[15px] leading-relaxed sm:text-base" style={{ color: 'var(--mute)' }}>{intro}</Reveal>}
        </div>
    );
}

function Note({ children }) {
    if (!children) return null;
    return <p className="mt-8 max-w-3xl text-[13px] leading-relaxed" style={{ color: 'var(--mute)' }}>{children}</p>;
}

// ── cards ───────────────────────────────────────────────────────────────
function Cards({ b, ctx }) {
    const n = b.items.length;
    // Plans with lists of what's included read better two by two.
    const dense = b.items.some((it) => it.points?.length);
    const cols = dense ? '' : n % 3 === 0 || n > 4 ? 'lg:grid-cols-3' : n === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-2';
    return (
        <Shell>
            <Heading kicker={b.kicker} heading={b.heading} intro={b.intro} ctx={ctx} />
            <ul className={`grid gap-3 sm:grid-cols-2 ${cols}`}>
                {b.items.map((it, i) => (
                    <Reveal as="li" key={i} delay={100 + i * 90} className="cine-glass flex flex-col rounded-[22px] p-6 sm:p-7">
                        <span className="num text-[12px]" style={{ color: ctx.glow }}>{String(i + 1).padStart(2, '0')}</span>
                        <h3 className="mt-4 text-[1.5rem] leading-tight" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{it.title}</h3>
                        {it.meta && <p className="mt-3 text-[1.05rem]" style={{ color: ctx.glow }}>{it.meta}</p>}
                        {paragraphs(it.body).map((p, j) => <p key={j} className="mt-3 text-[14px] leading-relaxed" style={{ color: 'var(--mute)' }}>{p}</p>)}
                        {it.points?.length > 0 && (
                            <ul className="mt-5 space-y-2 border-t pt-5" style={{ borderColor: 'var(--glass-line)' }}>
                                {it.points.map((pt, j) => (
                                    <li key={j} className="flex gap-2.5 text-[13.5px] leading-snug"><Check size={15} className="mt-0.5 shrink-0" style={{ color: ctx.glow }} /> <span>{pt}</span></li>
                                ))}
                            </ul>
                        )}
                    </Reveal>
                ))}
            </ul>
        </Shell>
    );
}

// ── person ──────────────────────────────────────────────────────────────
function Person({ b, ctx }) {
    const img = resolveImage(ctx.site, b.image);
    return (
        <Shell>
            <div className={`grid items-center gap-8 lg:gap-14 ${img ? 'lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]' : ''}`}>
                {img && (
                    <Reveal className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[28px]" style={{ border: '1px solid var(--glass-line)' }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img} alt={b.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                        <span className="absolute inset-0" style={{ background: 'linear-gradient(180deg, transparent 60%, rgba(0,0,0,.45))' }} />
                    </Reveal>
                )}
                <div>
                    {b.kicker && <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: ctx.glow }}>{b.kicker}</p>}
                    {b.name && <Kinetic as="h2" text={b.name} className="mt-4 text-[2.4rem] leading-[1.02] sm:text-[3.8rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }} />}
                    {b.role && <p className="mt-3 text-[14px]" style={{ color: 'var(--mute)' }}>{b.role}</p>}
                    {paragraphs(b.body).map((p, i) => <Reveal as="p" key={i} delay={150 + i * 100} className="mt-5 max-w-2xl text-[15px] leading-relaxed sm:text-base" style={{ color: i ? 'var(--mute)' : 'var(--ink)' }}>{p}</Reveal>)}
                </div>
            </div>
        </Shell>
    );
}

// ── gallery ─────────────────────────────────────────────────────────────
function Gallery({ b, ctx }) {
    const items = b.items.map((it) => ({ ...it, src: resolveImage(ctx.site, it.image) })).filter((it) => it.src);
    if (!items.length) return null;
    return (
        <section className="relative py-16 sm:py-24">
            <div className="mx-auto max-w-[1400px] px-5 sm:px-10"><Heading heading={b.heading} intro={b.intro} ctx={ctx} /></div>
            <ul className="mx-auto flex max-w-[1400px] snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-3 sm:px-10" style={{ scrollbarWidth: 'thin' }}>
                {items.map((it, i) => (
                    <li key={i} className={`relative shrink-0 snap-start overflow-hidden rounded-[22px] ${i % 3 === 0 ? 'w-[82%] sm:w-[520px]' : 'w-[70%] sm:w-[380px]'}`} style={{ border: '1px solid var(--glass-line)' }}>
                        <div className="relative aspect-[4/3]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={it.src} alt={it.caption} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                        </div>
                        {it.caption && <p className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-10 text-[13px]" style={{ background: 'linear-gradient(180deg, transparent, rgba(0,0,0,.75))' }}>{it.caption}</p>}
                    </li>
                ))}
            </ul>
        </section>
    );
}

// ── stages ──────────────────────────────────────────────────────────────
function StageDetail({ it, ctx }) {
    return (
        <div className="cine-glass rounded-[22px] p-6 sm:p-8">
            {it.label && <p className="text-[11px] uppercase tracking-[0.26em]" style={{ color: ctx.glow }}>{it.label}</p>}
            <h3 className="mt-3 text-[1.9rem] leading-[1.08] sm:text-[2.3rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{it.title}</h3>
            {it.summary && <p className="mt-4 text-[16px] leading-relaxed">{it.summary}</p>}
            {paragraphs(it.body).map((p, i) => <p key={i} className="mt-3 text-[14px] leading-relaxed" style={{ color: 'var(--mute)' }}>{p}</p>)}
            {it.tips?.length > 0 && (
                <>
                    <p className="mt-7 text-[11px] uppercase tracking-[0.24em]" style={{ color: 'var(--mute)' }}>{ctx.t.tipsHeading}</p>
                    <ul className="mt-3 space-y-2.5">
                        {it.tips.map((tip, i) => (
                            <li key={i} className="flex gap-3 text-[14px] leading-relaxed">
                                <Check size={16} className="mt-0.5 shrink-0" style={{ color: ctx.glow }} /> <span>{tip}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}

function Stages({ b, ctx }) {
    const [sel, setSel] = useState(0);
    const it = b.items[sel] || b.items[0];
    return (
        <Shell>
            <Heading heading={b.heading} intro={b.intro} ctx={ctx} />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] lg:gap-10">
                <ol className="space-y-2" aria-label={b.heading || ctx.t.stage}>
                    {b.items.map((s, i) => {
                        const on = i === sel;
                        return (
                            <li key={i}>
                                <button
                                    type="button"
                                    onClick={() => setSel(i)}
                                    aria-pressed={on}
                                    className={`flex w-full items-center gap-4 rounded-2xl border px-4 py-3.5 text-left transition-colors ${on ? 'bg-white/[0.09]' : 'hover:bg-white/[0.05]'}`}
                                    style={{ borderColor: on ? 'rgba(255,255,255,.22)' : 'var(--glass-line)' }}
                                >
                                    <span className="num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px]" style={on ? { background: ctx.accent, color: '#fff' } : { border: '1px solid var(--glass-line)', color: 'var(--mute)' }}>{i + 1}</span>
                                    <span className="min-w-0">
                                        {s.label && <span className="block text-[10px] uppercase tracking-[0.22em]" style={{ color: 'var(--mute)' }}>{s.label}</span>}
                                        <span className="block text-[15px] leading-snug">{s.title}</span>
                                    </span>
                                    <ChevronDown size={16} className={`ml-auto shrink-0 transition-transform lg:-rotate-90 ${on ? 'rotate-180 lg:rotate-0 lg:opacity-100' : 'opacity-40'}`} />
                                </button>
                                {/* Phones: the detail opens under the stage */}
                                {on && <div className="mt-2 lg:hidden"><StageDetail it={s} ctx={ctx} /></div>}
                            </li>
                        );
                    })}
                </ol>
                <div className="hidden lg:block">
                    <div className="sticky top-24" aria-live="polite">{it && <StageDetail key={sel} it={it} ctx={ctx} />}</div>
                </div>
            </div>
            <Note>{b.note}</Note>
        </Shell>
    );
}

// ── protocols ───────────────────────────────────────────────────────────
const LEVEL = {
    critical: { bg: 'rgba(239,68,68,.16)', fg: '#fecaca', line: 'rgba(239,68,68,.35)' },
    urgent: { bg: 'rgba(245,158,11,.15)', fg: '#fde68a', line: 'rgba(245,158,11,.32)' },
    info: { bg: 'rgba(255,255,255,.08)', fg: 'var(--ink)', line: 'var(--glass-line)' },
};

function Protocols({ b, ctx }) {
    const phone = (b.phone || '').replace(/[^\d+]/g, '');
    return (
        <Shell>
            <Heading heading={b.heading} intro={b.intro} ctx={ctx} />
            {(b.note || phone) && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4" style={{ background: LEVEL.critical.bg, borderColor: LEVEL.critical.line }}>
                    <p className="flex items-center gap-3 text-[15px]" style={{ color: LEVEL.critical.fg }}><AlertTriangle size={18} className="shrink-0" /> {b.note}</p>
                    {phone && <a href={`tel:${phone}`} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm !font-semibold text-[#0a0908]"><Phone size={15} /> {ctx.t.callNow(b.phone)}</a>}
                </div>
            )}
            <div className="space-y-3">
                {b.items.map((it, i) => {
                    const lv = LEVEL[it.level] || LEVEL.info;
                    return (
                        <details key={i} className="cine-glass group rounded-[22px] p-5 sm:p-6" open={i === 0}>
                            <summary className="flex cursor-pointer list-none items-center gap-4">
                                <span className="shrink-0 rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.18em]" style={{ background: lv.bg, color: lv.fg, borderColor: lv.line }}>{ctx.t[it.level] || ctx.t.info}</span>
                                <span className="text-[1.25rem] leading-tight sm:text-[1.45rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{it.title}</span>
                                <ChevronDown size={18} className="ml-auto shrink-0 opacity-60 transition-transform group-open:rotate-180" />
                            </summary>
                            <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                                {(it.summary || it.signs) && (
                                    <div>
                                        {it.summary && <p className="text-[15px] leading-relaxed">{it.summary}</p>}
                                        {it.signs && (
                                            <>
                                                <p className={`text-[11px] uppercase tracking-[0.24em] ${it.summary ? 'mt-5' : ''}`} style={{ color: 'var(--mute)' }}>{ctx.t.signs}</p>
                                                <p className="mt-2 text-[14px] leading-relaxed" style={{ color: 'var(--mute)' }}>{it.signs}</p>
                                            </>
                                        )}
                                    </div>
                                )}
                                {it.steps?.length > 0 && (
                                    <div className={it.summary || it.signs ? '' : 'md:col-span-2'}>
                                        <p className="text-[11px] uppercase tracking-[0.24em]" style={{ color: 'var(--mute)' }}>{ctx.t.whatToDo}</p>
                                        <ol className="mt-3 space-y-2.5">
                                            {it.steps.map((s, j) => (
                                                <li key={j} className="flex gap-3 text-[14px] leading-relaxed">
                                                    <span className="num mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px]" style={{ background: lv.bg, color: lv.fg }}>{j + 1}</span>
                                                    <span>{s}</span>
                                                </li>
                                            ))}
                                        </ol>
                                    </div>
                                )}
                            </div>
                        </details>
                    );
                })}
            </div>
        </Shell>
    );
}

// ── videos ──────────────────────────────────────────────────────────────
function VideoCard({ v, ctx }) {
    const [playing, setPlaying] = useState(false);
    return (
        <article className="cine-glass overflow-hidden rounded-[22px]">
            <div className="relative aspect-video bg-black">
                {playing ? (
                    <iframe
                        src={`https://www.youtube-nocookie.com/embed/${v.youtube}?autoplay=1&rel=0`}
                        title={v.title}
                        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                        allowFullScreen
                        className="absolute inset-0 h-full w-full border-0"
                    />
                ) : (
                    <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0" aria-label={`${ctx.t.playVideo}: ${v.title}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`https://i.ytimg.com/vi/${v.youtube}/hqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100" />
                        <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                        <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#0a0908] shadow-xl transition-transform group-hover:scale-110">
                            <Play size={20} className="ml-0.5" fill="currentColor" />
                        </span>
                    </button>
                )}
            </div>
            <div className="p-5">
                {v.tag && <p className="text-[10px] uppercase tracking-[0.24em]" style={{ color: ctx.glow }}>{v.tag}</p>}
                <h3 className="mt-2 text-[1.2rem] leading-snug" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{v.title}</h3>
                {v.body && <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--mute)' }}>{v.body}</p>}
            </div>
        </article>
    );
}

function Videos({ b, ctx }) {
    const items = b.items.filter((v) => v.youtube);
    const tags = [...new Set(items.map((v) => v.tag).filter(Boolean))];
    const [tag, setTag] = useState('');
    const shown = tag ? items.filter((v) => v.tag === tag) : items;
    return (
        <Shell>
            <Heading heading={b.heading} intro={b.intro} ctx={ctx} />
            {tags.length > 1 && (
                <div className="mb-6 flex flex-wrap gap-2" role="group">
                    {['', ...tags].map((tg) => (
                        <button key={tg || 'all'} type="button" onClick={() => setTag(tg)} aria-pressed={tag === tg}
                            className={`rounded-full px-4 py-2 text-[13px] transition-colors ${tag === tg ? 'bg-white text-[#0a0908]' : 'cine-glass hover:bg-white/10'}`}>
                            {tg || ctx.t.all}
                        </button>
                    ))}
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((v) => <VideoCard key={v.youtube} v={v} ctx={ctx} />)}
            </div>
            <Note>{b.note}</Note>
        </Shell>
    );
}

// ── scenarios (choose the best response) ────────────────────────────────
const CALM_START = 30;
const CALM_CHANGE = { best: 25, mistake: -5, harmful: -15 };
const QUALITY = {
    best: { fg: '#bbf7d0', bg: 'rgba(34,197,94,.14)', line: 'rgba(34,197,94,.45)' },
    mistake: { fg: '#fde68a', bg: 'rgba(245,158,11,.13)', line: 'rgba(245,158,11,.42)' },
    harmful: { fg: '#fecaca', bg: 'rgba(239,68,68,.14)', line: 'rgba(239,68,68,.45)' },
};

function shuffled(arr) {
    const a = arr.map((x, i) => [Math.random(), i]);
    a.sort((x, y) => x[0] - y[0]);
    return a.map(([, i]) => i);
}

function Meter({ label, value }) {
    const hue = value >= 70 ? '#86efac' : value >= 40 ? '#fde68a' : '#fca5a5';
    return (
        <div className="min-w-[180px]">
            <div className="flex justify-between text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mute)' }}>
                <span>{label}</span><span className="num" style={{ color: 'var(--ink)' }}>{value}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
                <div className="h-full rounded-full transition-[width,background] duration-700" style={{ width: `${value}%`, background: hue, boxShadow: `0 0 18px ${hue}` }} />
            </div>
        </div>
    );
}

function Scenario({ s, b, ctx, onExit }) {
    const topRef = useRef(null);
    const [phase, setPhase] = useState('intro'); // intro | step | end
    const [step, setStep] = useState(0);
    const [order, setOrder] = useState([]);
    const [picked, setPicked] = useState(null);
    const [calm, setCalm] = useState(CALM_START);
    const [bests, setBests] = useState(0);
    const steps = s.steps.filter((st) => st.options?.length);
    const cur = steps[step];

    const focusTop = useCallback(() => {
        const el = topRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.top > window.innerHeight * 0.4) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, []);

    const goStep = (i) => {
        setStep(i);
        setOrder(shuffled(steps[i].options));
        setPicked(null);
        setPhase('step');
        focusTop();
    };
    const choose = (idx) => {
        if (picked !== null) return;
        const q = cur.options[idx].quality;
        setPicked(idx);
        setCalm((c) => Math.max(0, Math.min(100, c + (CALM_CHANGE[q] || 0))));
        if (q === 'best') setBests((n) => n + 1);
    };
    const restart = () => { setCalm(CALM_START); setBests(0); setPhase('intro'); setPicked(null); focusTop(); };

    const img = resolveImage(ctx.site, phase === 'end' ? s.image_end || s.image : s.image);
    const chosen = picked !== null ? cur?.options[picked] : null;
    const bestOpt = cur?.options.find((o) => o.quality === 'best');

    return (
        <div ref={topRef} className="scroll-mt-24">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <button type="button" onClick={onExit} className="cine-glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] hover:bg-white/10"><ArrowLeft size={15} /> {ctx.t.allScenarios}</button>
                {b.meter && <Meter label={b.meter} value={calm} />}
            </div>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.2fr)] lg:gap-10">
                {img ? (
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[26px] lg:sticky lg:top-24 lg:aspect-auto lg:h-[min(72vh,640px)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img key={img} src={img} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ animation: 'cine-rise .9s cubic-bezier(.16,1,.3,1) both' }} />
                        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, transparent 55%, rgba(0,0,0,.55))' }} />
                        <p className="absolute bottom-4 left-5 right-5 text-[11px] uppercase tracking-[0.24em] text-white/80">{s.tag}</p>
                    </div>
                ) : <div className="hidden lg:block" />}

                <div aria-live="polite">
                    {phase === 'intro' && (
                        <div style={{ animation: 'cine-rise .7s cubic-bezier(.16,1,.3,1) both' }}>
                            {s.level && <p className="text-[11px] uppercase tracking-[0.26em]" style={{ color: ctx.glow }}>{s.level}</p>}
                            <h3 className="mt-3 text-[2rem] leading-[1.06] sm:text-[2.6rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{s.title}</h3>
                            {s.opening && <p className="mt-6 border-l-2 pl-5 text-[1.15rem] leading-relaxed sm:text-[1.3rem]" style={{ borderColor: ctx.glow, fontFamily: ctx.type.family }}>{s.opening}</p>}
                            {s.context && (
                                <div className="cine-glass mt-6 rounded-2xl p-5">
                                    <p className="text-[11px] uppercase tracking-[0.24em]" style={{ color: 'var(--mute)' }}>{ctx.t.why}</p>
                                    <p className="mt-2 text-[14px] leading-relaxed" style={{ color: 'var(--mute)' }}>{s.context}</p>
                                </div>
                            )}
                            {steps.length > 0 && (
                                <button type="button" onClick={() => goStep(0)} className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm !font-semibold text-[#0a0908] hover:bg-white/90">
                                    {ctx.t.begin} <ArrowRight size={16} />
                                </button>
                            )}
                        </div>
                    )}

                    {phase === 'step' && cur && (
                        <div key={step} style={{ animation: 'cine-rise .6s cubic-bezier(.16,1,.3,1) both' }}>
                            <div className="flex items-center gap-3">
                                {steps.map((_, i) => <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i <= step ? ctx.glow : 'rgba(255,255,255,.12)' }} />)}
                            </div>
                            <p className="mt-5 text-[11px] uppercase tracking-[0.26em]" style={{ color: ctx.glow }}>{ctx.t.stepOf(step + 1, steps.length)}{cur.label ? ` · ${cur.label}` : ''}</p>
                            <p className="mt-3 text-[1.35rem] leading-snug sm:text-[1.6rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{cur.situation}</p>
                            <div className="mt-6 space-y-3">
                                {order.map((idx) => {
                                    const o = cur.options[idx];
                                    const isPicked = picked === idx;
                                    const reveal = picked !== null && (isPicked || o.quality === 'best');
                                    const q = QUALITY[o.quality];
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => choose(idx)}
                                            disabled={picked !== null}
                                            className={`block w-full rounded-2xl border p-4 text-left text-[15px] leading-relaxed transition-[background,border-color,opacity] ${picked === null ? 'hover:bg-white/[0.08]' : ''}`}
                                            style={{
                                                background: reveal ? q.bg : 'rgba(255,255,255,.04)',
                                                borderColor: reveal ? q.line : 'var(--glass-line)',
                                                opacity: picked !== null && !reveal ? 0.45 : 1,
                                            }}
                                        >
                                            {o.text}
                                            {reveal && <span className="mt-2 block text-[11px] uppercase tracking-[0.2em]" style={{ color: q.fg }}>{isPicked ? ctx.t[o.quality] : ctx.t.bestWas}</span>}
                                        </button>
                                    );
                                })}
                            </div>
                            {chosen && (
                                <div className="mt-5 rounded-2xl border p-5" style={{ borderColor: QUALITY[chosen.quality].line, background: 'rgba(0,0,0,.25)', animation: 'cine-rise .5s cubic-bezier(.16,1,.3,1) both' }}>
                                    <p className="text-[14px] leading-relaxed">{chosen.feedback}</p>
                                    {chosen.quality !== 'best' && bestOpt?.feedback && <p className="mt-3 border-t pt-3 text-[13px] leading-relaxed" style={{ borderColor: 'var(--glass-line)', color: 'var(--mute)' }}>{bestOpt.feedback}</p>}
                                    <button
                                        type="button"
                                        onClick={() => (step + 1 < steps.length ? goStep(step + 1) : (setPhase('end'), focusTop()))}
                                        className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm !font-semibold text-[#0a0908] hover:bg-white/90"
                                    >
                                        {step + 1 < steps.length ? ctx.t.continue : ctx.t.seeEnding} <ArrowRight size={15} />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {phase === 'end' && (
                        <div style={{ animation: 'cine-rise .7s cubic-bezier(.16,1,.3,1) both' }}>
                            <p className="text-[11px] uppercase tracking-[0.26em]" style={{ color: ctx.glow }}>{ctx.t.score(bests, steps.length)}</p>
                            <h3 className="mt-3 text-[2rem] leading-[1.06] sm:text-[2.6rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{s.title}</h3>
                            {s.ending && <p className="mt-5 text-[1.1rem] leading-relaxed" style={{ fontFamily: ctx.type.family }}>{s.ending}</p>}
                            {s.lesson && (
                                <div className="mt-6 rounded-2xl p-5" style={{ background: ctx.accent }}>
                                    <p className="text-[11px] uppercase tracking-[0.24em] text-white/75">{ctx.t.lesson}</p>
                                    <p className="mt-2 text-[15px] leading-relaxed text-white">{s.lesson}</p>
                                </div>
                            )}
                            <div className="mt-7 flex flex-wrap gap-2.5">
                                <button type="button" onClick={restart} className="cine-glass inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm hover:bg-white/10"><RotateCcw size={15} /> {ctx.t.tryAgain}</button>
                                <button type="button" onClick={onExit} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm !font-semibold text-[#0a0908] hover:bg-white/90">{ctx.t.another} <ArrowRight size={15} /></button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function Scenarios({ b, ctx }) {
    const [active, setActive] = useState(null);
    const items = b.items.filter((s) => s.title);
    if (active !== null && items[active]) {
        return <Shell><Scenario key={active} s={items[active]} b={b} ctx={ctx} onExit={() => setActive(null)} /></Shell>;
    }
    return (
        <Shell>
            <Heading heading={b.heading} intro={b.intro} ctx={ctx} />
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((s, i) => {
                    const img = resolveImage(ctx.site, s.image);
                    return (
                        <Reveal as="li" key={i} delay={80 + (i % 3) * 90}>
                            <button type="button" onClick={() => setActive(i)} className="cine-glass group flex h-full w-full flex-col overflow-hidden rounded-[22px] text-left">
                                {img && (
                                    <span className="relative block aspect-[16/10] overflow-hidden">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
                                    </span>
                                )}
                                <span className="flex flex-1 flex-col p-5">
                                    <span className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.22em]" style={{ color: 'var(--mute)' }}>
                                        <span className="truncate">{s.tag}</span>{s.level && <span className="shrink-0" style={{ color: ctx.glow }}>{s.level}</span>}
                                    </span>
                                    <span className="mt-3 block text-[1.3rem] leading-tight" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{s.title}</span>
                                    {s.brief && <span className="mt-2 block text-[13px] leading-relaxed" style={{ color: 'var(--mute)' }}>{s.brief}</span>}
                                    <span className="mt-auto inline-flex items-center gap-2 pt-4 text-[13px] !font-semibold">{ctx.t.begin} <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" /></span>
                                </span>
                            </button>
                        </Reveal>
                    );
                })}
            </ul>
            <Note>{b.note}</Note>
        </Shell>
    );
}

// ── timer ───────────────────────────────────────────────────────────────
function chime() {
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        [523.25, 659.25, 783.99].forEach((f, i) => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = ctx.currentTime + i * 0.35;
            o.frequency.value = f;
            g.gain.setValueAtTime(0, t0);
            g.gain.linearRampToValueAtTime(0.12, t0 + 0.05);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
            o.connect(g).connect(ctx.destination);
            o.start(t0);
            o.stop(t0 + 1.7);
        });
        setTimeout(() => ctx.close(), 2600);
    } catch { /* no audio */ }
}

function Timer({ b, ctx }) {
    const total = b.seconds || 90;
    const [left, setLeftState] = useState(total);
    const [running, setRunning] = useState(false);
    const [sound, setSound] = useState(false);
    const chimeId = useId();
    const leftRef = useRef(total);
    const soundRef = useRef(false);
    useEffect(() => { soundRef.current = sound; }, [sound]);
    const setLeft = (n) => { leftRef.current = n; setLeftState(n); };
    useEffect(() => {
        if (!running) return undefined;
        const id = setInterval(() => {
            const next = Math.max(0, leftRef.current - 1);
            leftRef.current = next;
            setLeftState(next);
            // The end of the pause: stop, and chime if the visitor asked for it.
            if (next === 0) {
                setRunning(false);
                if (soundRef.current) chime();
            }
        }, 1000);
        return () => clearInterval(id);
    }, [running]);
    const say = left === 0 ? (b.done || ctx.t.done) : running && [60, 30, 10].includes(left) ? ctx.t.secondsLeft(left) : '';
    const r = 112;
    const c = 2 * Math.PI * r;
    const isDone = left === 0;
    return (
        <Shell tight>
            <div className="cine-glass grid items-center gap-10 rounded-[28px] p-6 sm:p-10 lg:grid-cols-[1.1fr_1fr]">
                <div>
                    {b.kicker && <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: ctx.glow }}>{b.kicker}</p>}
                    {b.heading && <h2 className="mt-3 text-[2rem] leading-[1.05] sm:text-[2.8rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{b.heading}</h2>}
                    {b.body && <p className="mt-4 text-[15px] leading-relaxed" style={{ color: 'var(--mute)' }}>{b.body}</p>}
                    {b.intro && <p className="mt-3 text-[14px] leading-relaxed" style={{ color: 'var(--mute)' }}>{b.intro}</p>}
                </div>
                <div className="flex flex-col items-center">
                    <div className="relative h-[220px] w-[220px] sm:h-[260px] sm:w-[260px]">
                        <svg viewBox="0 0 260 260" className="h-full w-full -rotate-90" aria-hidden="true">
                            <circle cx="130" cy="130" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="6" />
                            <circle cx="130" cy="130" r={r} fill="none" stroke={ctx.glow} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - left / total)} style={{ transition: 'stroke-dashoffset 1s linear', filter: `drop-shadow(0 0 10px ${ctx.glow})` }} />
                        </svg>
                        <div className="absolute inset-0 grid place-items-center text-center">
                            <div>
                                {isDone
                                    ? <Check size={44} className="mx-auto" style={{ color: ctx.glow }} />
                                    : <p className="num text-[3.6rem] leading-none" style={{ fontFamily: ctx.type.family }}>{left}</p>}
                                <p className="mt-2 text-[11px] uppercase tracking-[0.24em]" style={{ color: 'var(--mute)' }}>{isDone ? ctx.t.done : ctx.t.seconds}</p>
                            </div>
                        </div>
                    </div>
                    {isDone && b.done && <p className="mt-4 max-w-xs text-center text-[14px] leading-relaxed">{b.done}</p>}
                    <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                        {isDone ? (
                            <button type="button" onClick={() => setLeft(total)} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm !font-semibold text-[#0a0908]"><RotateCcw size={15} /> {ctx.t.startAgain}</button>
                        ) : (
                            <>
                                <button type="button" onClick={() => setRunning((x) => !x)} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm !font-semibold text-[#0a0908]">
                                    {running ? ctx.t.pause : left < total ? ctx.t.resume : ctx.t.start}
                                </button>
                                {left < total && <button type="button" onClick={() => { setRunning(false); setLeft(total); }} className="cine-glass inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm"><RotateCcw size={14} /> {ctx.t.reset}</button>}
                            </>
                        )}
                    </div>
                    <label htmlFor={chimeId} className="mt-4 flex cursor-pointer items-center gap-2 text-[12px]" style={{ color: 'var(--mute)' }}>
                        <input id={chimeId} type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} className="h-4 w-4 accent-white" /> {ctx.t.chime}
                    </label>
                    <p className="sr-only" aria-live="polite">{say}</p>
                </div>
            </div>
        </Shell>
    );
}

// ── breathing ───────────────────────────────────────────────────────────
const BREATH_PHASES = ['inhale', 'hold', 'exhale'];

function Breathing({ b, ctx }) {
    const pattern = b.pattern?.length === 3 ? b.pattern : [4, 4, 8];
    const key = pattern.join('-');
    const [run, setRun] = useState(false);
    // One state object, advanced by a pure step: phase index, seconds left, cycles.
    const [st, setSt] = useState({ i: 0, left: pattern[0] || 4, cycles: 0 });
    useEffect(() => {
        if (!run) return undefined;
        const secs = key.split('-').map(Number);
        const id = setInterval(() => setSt((s) => {
            if (s.left > 1) return { ...s, left: s.left - 1 };
            let i = s.i;
            let cycles = s.cycles;
            do {
                i = (i + 1) % 3;
                if (i === 0) cycles += 1;
            } while (!secs[i]);
            return { i, left: secs[i], cycles };
        }), 1000);
        return () => clearInterval(id);
    }, [run, key]);
    const i = st.i;
    const left = st.left;
    const cycles = st.cycles;
    const phases = BREATH_PHASES.map((n, k) => [n, pattern[k]]);
    const [name, secs] = phases[i];
    const scale = run && name !== 'exhale' ? 1 : 0.72;
    const ms = run ? (name === 'hold' ? 300 : secs * 1000) : 600;
    return (
        <Shell tight>
            <div className="cine-glass grid items-center gap-10 rounded-[28px] p-6 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
                <div className="order-2 flex flex-col items-center lg:order-1">
                    <div className="relative grid h-[240px] w-[240px] place-items-center sm:h-[280px] sm:w-[280px]">
                        <span className="absolute inset-0 rounded-full border" style={{ borderColor: 'var(--glass-line)' }} />
                        <span
                            className="absolute inset-[6%] rounded-full motion-reduce:!transform-none"
                            style={{ transform: `scale(${scale})`, transition: `transform ${ms}ms ease-in-out`, background: `radial-gradient(circle at 40% 35%, rgba(255,255,255,.55), ${ctx.glow} 40%, ${ctx.accent} 100%)`, boxShadow: `0 0 70px -10px ${ctx.glow}` }}
                        />
                        <div className="relative text-center text-[#0a0908]">
                            {/* Idle: the rhythm itself, short enough to sit inside the smallest circle */}
                            <p className={`${run ? 'text-[1.45rem]' : 'num text-[1.2rem] tracking-[0.12em]'} leading-none`} style={run ? { fontFamily: ctx.type.family, ...ctx.type.heading } : undefined}>{run ? ctx.t[name] : pattern.filter((n) => n > 0).join(' · ')}</p>
                            {run && <p className="num mt-2 text-[2rem] leading-none">{left}</p>}
                        </div>
                    </div>
                    <div className="mt-6 flex items-center gap-4">
                        <button type="button" onClick={() => { setRun((x) => !x); setSt((s) => ({ ...s, i: 0, left: pattern[0] || pattern[1] || 4 })); }} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm !font-semibold text-[#0a0908]">
                            {run ? <><X size={15} /> {ctx.t.stop}</> : ctx.t.startBreathing}
                        </button>
                        {cycles > 0 && <p className="text-[12px]" style={{ color: 'var(--mute)' }}>{ctx.t.cycles(cycles)}</p>}
                    </div>
                    <p className="sr-only" aria-live="polite">{run ? `${ctx.t[name]}, ${secs}` : ''}</p>
                </div>
                <div className="order-1 lg:order-2">
                    {b.kicker && <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: ctx.glow }}>{b.kicker}</p>}
                    {b.heading && <h2 className="mt-3 text-[2rem] leading-[1.05] sm:text-[2.8rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{b.heading}</h2>}
                    {b.body && <p className="mt-4 text-[15px] leading-relaxed" style={{ color: 'var(--mute)' }}>{b.body}</p>}
                    {b.intro && <p className="mt-3 text-[14px] leading-relaxed" style={{ color: 'var(--mute)' }}>{b.intro}</p>}
                </div>
            </div>
        </Shell>
    );
}

// ── quote, text, cta ────────────────────────────────────────────────────
function Quote({ b, ctx }) {
    return (
        <Shell>
            <Reveal className="mx-auto max-w-4xl text-center">
                <p className="text-[1.9rem] leading-[1.2] sm:text-[3rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading, fontStyle: ctx.type.italic ? 'italic' : 'normal' }}>“{b.text}”</p>
                {b.by && <p className="mt-6 text-[11px] uppercase tracking-[0.3em]" style={{ color: ctx.glow }}>{b.by}</p>}
            </Reveal>
        </Shell>
    );
}

function Text({ b, ctx }) {
    return (
        <Shell tight>
            <div className="max-w-3xl">
                {b.heading && <h2 className="text-[1.8rem] leading-tight sm:text-[2.4rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{b.heading}</h2>}
                <div className="mt-5 space-y-4">
                    {paragraphs(b.body).map((p, i) => <p key={i} className="text-[15px] leading-relaxed" style={{ color: 'var(--mute)' }}>{p}</p>)}
                </div>
            </div>
        </Shell>
    );
}

function Cta({ b, ctx }) {
    const pill = 'inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm !font-semibold text-[#0a0908] hover:bg-white/90';
    let action = null;
    if (b.action === 'call' && ctx.tel) action = <a href={ctx.tel} className={pill}><Phone size={16} /> {b.label || ctx.t.call}</a>;
    else if (b.action === 'whatsapp' && ctx.wa) action = <a href={ctx.wa} target="_blank" rel="noopener noreferrer" className={pill}><MessageCircle size={16} /> {b.label || ctx.t.whatsapp}</a>;
    else if (b.action === 'link' && b.url) action = <a href={b.url} target="_blank" rel="noopener noreferrer" className={pill}><CreditCard size={16} /> {b.label || b.url.replace(/^https:\/\//, '').split('/')[0]}</a>;
    else if (b.action === 'page' && b.page && ctx.site.pages?.some((p) => p.slug === b.page)) action = <a href={siteHref(ctx.links, { page: b.page, lang: ctx.lang })} className={pill}>{b.label || ctx.t.next} <ArrowRight size={16} /></a>;
    else action = <TalkButton disabled={ctx.preview} className={pill}><Mic size={16} /> {b.label || ctx.t.talkTo(ctx.agent)}</TalkButton>;
    return (
        <Shell tight>
            <div className="relative overflow-hidden rounded-[28px] p-8 sm:p-12" style={{ background: `radial-gradient(120% 140% at 0% 0%, ${ctx.accent}, #0f0d0b 70%)`, border: '1px solid var(--glass-line)' }}>
                <div className="grid items-end gap-6 md:grid-cols-[1fr_auto]">
                    <div className="max-w-2xl">
                        {b.heading && <h2 className="text-[1.9rem] leading-[1.08] sm:text-[2.6rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{b.heading}</h2>}
                        {b.body && <p className="mt-4 text-[15px] leading-relaxed text-white/75">{b.body}</p>}
                    </div>
                    <div>{action}</div>
                </div>
            </div>
        </Shell>
    );
}

// ── form ────────────────────────────────────────────────────────────────
const FIELD_TYPE = { name: 'text', email: 'email', phone: 'tel', date: 'date' };
const AUTOCOMPLETE = { name: 'name', email: 'email', phone: 'tel' };

function Form({ b, ctx }) {
    const [status, setStatus] = useState('idle'); // idle | sending | sent | failed
    const formName = /^[a-z0-9-]{1,40}$/.test(b.name || '') ? b.name : 'contact';
    const input = 'mt-2 w-full rounded-2xl border bg-white/[0.04] px-4 py-3 text-[15px] text-white placeholder:text-white/35 focus:border-white/40 focus:outline-none';
    const pill = 'inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm !font-semibold text-[#0a0908] hover:bg-white/90';

    // Only a site with a form inbox (Netlify Forms on an exported site) can
    // receive messages; anywhere else, offer the direct ways to get in touch.
    if (ctx.links?.forms !== 'netlify') {
        return (
            <Shell tight>
                <div className="cine-glass flex flex-wrap items-end justify-between gap-6 rounded-[28px] p-8 sm:p-10">
                    <div className="max-w-2xl">
                        {b.heading && <h2 className="text-[1.9rem] leading-[1.08] sm:text-[2.4rem]" style={{ fontFamily: ctx.type.family, ...ctx.type.heading }}>{b.heading}</h2>}
                        {b.intro && <p className="mt-4 text-[15px] leading-relaxed" style={{ color: 'var(--mute)' }}>{b.intro}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        <TalkButton disabled={ctx.preview} className={pill}><Mic size={16} /> {ctx.t.talkTo(ctx.agent)}</TalkButton>
                        {ctx.tel && <a href={ctx.tel} className="cine-glass inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-sm"><Phone size={16} /> {ctx.t.call}</a>}
                        {ctx.wa && <a href={ctx.wa} target="_blank" rel="noopener noreferrer" className="cine-glass inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-sm"><MessageCircle size={16} /> {ctx.t.whatsapp}</a>}
                    </div>
                </div>
            </Shell>
        );
    }

    const submit = async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setStatus('sending');
        try {
            const res = await fetch('/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams(new FormData(form)).toString(),
            });
            if (!res.ok) throw new Error(String(res.status));
            form.reset();
            setStatus('sent');
        } catch {
            setStatus('failed');
        }
    };

    return (
        <Shell>
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
                <Heading heading={b.heading} intro={b.intro} ctx={ctx} />
                <div className="cine-glass rounded-[28px] p-6 sm:p-9">
                    {status === 'sent' ? (
                        <div role="status" className="py-8 text-center">
                            <Check size={40} className="mx-auto" style={{ color: ctx.glow }} />
                            <p className="mx-auto mt-5 max-w-md text-[16px] leading-relaxed">{b.success}</p>
                            <button type="button" onClick={() => setStatus('idle')} className="cine-glass mt-7 rounded-full px-5 py-3 text-sm hover:bg-white/10">{ctx.t.sendAnother}</button>
                        </div>
                    ) : (
                        // data-netlify / netlify-honeypot let Netlify find this form when the site is deployed.
                        <form name={formName} method="POST" data-netlify="true" netlify-honeypot="bot-field" onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
                            <input type="hidden" name="form-name" value={formName} />
                            <p hidden><label>Do not fill this out: <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
                            {b.fields.map((f, i) => {
                                const id = `${formName}-${f.field}-${i}`;
                                const req = f.required === 'yes';
                                const wide = f.field === 'message' || f.field === 'interest';
                                return (
                                    <label key={id} htmlFor={id} className={`block text-[13px] ${wide ? 'sm:col-span-2' : ''}`} style={{ color: 'var(--mute)' }}>
                                        {f.label} {!req && <span className="opacity-60">{ctx.t.optional}</span>}
                                        {f.field === 'message' ? (
                                            <textarea id={id} name="message" rows={5} required={req} placeholder={f.placeholder} className={`${input} resize-y`} style={{ borderColor: 'var(--glass-line)' }} />
                                        ) : f.field === 'interest' ? (
                                            <select id={id} name="interest" required={req} defaultValue="" className={`${input} appearance-none`} style={{ borderColor: 'var(--glass-line)' }}>
                                                <option value="" disabled>{f.placeholder || ctx.t.choose}</option>
                                                {f.options.map((o) => <option key={o} value={o} className="text-black">{o}</option>)}
                                            </select>
                                        ) : (
                                            <input id={id} name={f.field} type={FIELD_TYPE[f.field] || 'text'} required={req} autoComplete={AUTOCOMPLETE[f.field]} placeholder={f.placeholder} className={input} style={{ borderColor: 'var(--glass-line)' }} />
                                        )}
                                    </label>
                                );
                            })}
                            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                                <button type="submit" disabled={status === 'sending'} className={`${pill} disabled:opacity-60`}><Send size={15} /> {status === 'sending' ? ctx.t.sending : b.submit || ctx.t.continue}</button>
                                {b.note && <p className="text-[12px]" style={{ color: 'var(--mute)' }}>{b.note}</p>}
                            </div>
                            {status === 'failed' && <p role="alert" className="text-[14px] text-[#fecaca] sm:col-span-2">{b.error}</p>}
                        </form>
                    )}
                </div>
            </div>
        </Shell>
    );
}

const RENDER = { form: Form, cards: Cards, person: Person, gallery: Gallery, stages: Stages, protocols: Protocols, videos: Videos, scenarios: Scenarios, timer: Timer, breathing: Breathing, quote: Quote, text: Text, cta: Cta };

// ctx: { site, t, type, glow, accent, links, lang, preview, agent, tel, wa }
export default function CinemaBlocks({ blocks = [], ctx }) {
    return blocks.map((b, i) => {
        const Block = RENDER[b.kind];
        if (!Block) return null;
        if (Array.isArray(b.items) && !b.items.length) return null;
        return <Block key={i} b={b} ctx={ctx} />;
    });
}

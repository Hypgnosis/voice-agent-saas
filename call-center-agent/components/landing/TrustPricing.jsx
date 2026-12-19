'use client';
import { useMemo, useState } from 'react';
import { Check, FileText, KeyRound, LifeBuoy, Lock, Plus } from 'lucide-react';
import { Reveal } from '@/components/sites/Motion';

const ICONS = { lock: Lock, key: KeyRound, transcript: FileText, handoff: LifeBuoy };

function Slider({ label, value, set, min, max, step, prefix = '', suffix = '' }) {
    return (
        <label className="block">
            <span className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-ink-soft">{label}</span>
                <span className="font-mono text-sm text-ink num">{prefix}{value}{suffix}</span>
            </span>
            <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="mt-3 w-full accent-[#d9dbe4]" />
        </label>
    );
}

// The visitor's own numbers, nothing invented: missed contacts a week x share
// that would have booked x average booking value, per month.
export function Roi({ t }) {
    const r = t.roi;
    const [missed, setMissed] = useState(10);
    const [share, setShare] = useState(30);
    const [value, setValue] = useState(80);
    const monthly = useMemo(() => Math.round(missed * 4.33 * (share / 100) * value), [missed, share, value]);
    const fmt = (n) => new Intl.NumberFormat(t.lang === 'es' ? 'es-MX' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
    return (
        <section className="relative mx-auto max-w-6xl px-6 py-[10vh] sm:px-10">
            <div className="panel grid gap-10 p-7 sm:p-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                    <Reveal as="h2" className="display text-[2rem] leading-[1.06] text-ink sm:text-[2.6rem]">{r.h2}</Reveal>
                    <div className="mt-8 space-y-7">
                        <Slider label={r.missed} value={missed} set={setMissed} min={1} max={80} step={1} />
                        <Slider label={r.share} value={share} set={setShare} min={5} max={80} step={5} suffix="%" />
                        <Slider label={r.value} value={value} set={setValue} min={20} max={600} step={10} prefix="$" />
                    </div>
                </div>
                <div className="flex flex-col justify-end border-t border-line pt-8 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                    <p className="text-sm text-ink-mute">{r.result}</p>
                    <p className="display mt-2 text-[3.4rem] leading-none text-ink num sm:text-[4.2rem]" aria-live="polite">{fmt(monthly)}</p>
                    <p className="mt-4 text-sm leading-relaxed text-ink-mute">{r.note('$249')}</p>
                </div>
            </div>
        </section>
    );
}

export function Trust({ t }) {
    const tr = t.trust;
    return (
        <section className="relative mx-auto max-w-6xl px-6 py-[12vh] sm:px-10">
            <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-4">
                    <Reveal as="h2" className="display text-[2.2rem] leading-[1.05] text-ink sm:text-[3rem] lg:sticky lg:top-28">{tr.h2}</Reveal>
                </div>
                <dl className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:col-span-8">
                    {tr.points.map(({ icon, title, desc }, i) => {
                        const Icon = ICONS[icon] || Lock;
                        return (
                            <Reveal key={title} delay={i * 60} className="border-t border-line pt-6">
                                <dt className="flex items-center gap-3 text-[1.05rem] font-medium text-ink"><Icon size={17} className="text-ink-soft" /> {title}</dt>
                                <dd className="mt-3 leading-relaxed text-ink-soft">{desc}</dd>
                            </Reveal>
                        );
                    })}
                </dl>
            </div>
        </section>
    );
}

export function Pricing({ t }) {
    const p = t.pricing;
    return (
        <section id="pricing" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-[12vh] sm:px-10">
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-[55%] h-[70%] w-[80%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(217,219,228,.06),transparent)]" />
            <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                <div>
                    <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.6rem]">{p.h2}</Reveal>
                    <p className="mt-3 text-ink-soft">{p.sub}</p>
                </div>
                <ul className="flex flex-wrap gap-2">
                    {p.terms.map((x) => <li key={x} className="chip h-7 px-3 text-xs text-ink"><Check size={12} className="text-ok" /> {x}</li>)}
                </ul>
            </div>

            <div className="relative mt-10 grid gap-4 lg:grid-cols-3">
                {p.tiers.map((tier, i) => (
                    <Reveal
                        key={tier.id}
                        delay={i * 70}
                        className={`relative flex flex-col rounded-[20px] p-7 sm:p-8 ${tier.featured ? 'border border-line-strong bg-[linear-gradient(180deg,#15151c,#0e0e13)] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_30px_60px_-30px_rgba(0,0,0,.9)]' : 'panel'}`}
                    >
                        {tier.featured && <span aria-hidden className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />}
                        <h3 className="text-lg font-medium text-ink">{tier.name}</h3>
                        <p className="mt-1 text-sm text-ink-mute">{tier.tagline}</p>
                        <p className="mt-7 flex items-baseline gap-2">
                            <span className="display text-5xl text-ink num">{tier.price || p.custom}</span>
                            {tier.price && <span className="text-sm text-ink-mute">{p.perMonth}</span>}
                        </p>
                        <div className="my-7 h-px bg-line" />
                        <ul className="flex-1 space-y-3">
                            {tier.features.map((f) => (
                                <li key={f} className="flex items-start gap-2.5 text-[0.94rem] leading-snug text-ink-soft">
                                    <Check size={16} className="mt-0.5 shrink-0 text-ink" /> {f}
                                </li>
                            ))}
                        </ul>
                        <a href="#demo" className={`btn mt-8 ${tier.featured ? 'btn-primary' : 'btn-secondary'}`}>{p.cta}</a>
                    </Reveal>
                ))}
            </div>
            <p className="relative mt-5 text-sm text-ink-mute">{p.footnote}</p>
        </section>
    );
}

export function Faq({ t }) {
    const f = t.faq;
    return (
        <section id="faq" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-[12vh] sm:px-10">
            <div className="grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-4">
                    <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.2rem] lg:sticky lg:top-28">{f.h2}</Reveal>
                </div>
                <div className="divide-y divide-line border-y border-line lg:col-span-8">
                    {f.items.map((it) => (
                        <details key={it.q} className="group py-1">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-[1.02rem] text-ink [&::-webkit-details-marker]:hidden">
                                {it.q}
                                <Plus size={18} className="shrink-0 text-ink-mute transition-transform duration-200 group-open:rotate-45" />
                            </summary>
                            <p className="max-w-2xl pb-5 leading-relaxed text-ink-soft">{it.a}</p>
                        </details>
                    ))}
                </div>
            </div>
        </section>
    );
}

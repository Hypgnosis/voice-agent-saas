'use client';
// Industries: pick a business type, see the talking site we'd build for it,
// what the receptionist handles, and talk to a demo receptionist for it
// (voice, or a typed question). The three businesses are fictional.
import { useState } from 'react';
import { Check, MessageSquareText, Mic } from 'lucide-react';
import { Reveal } from '@/components/sites/Motion';
import { useDemo } from './Demo';

function SitePreview({ site, onTalk, talkLabel }) {
    return (
        <div className="panel overflow-hidden p-0">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
                <span className="ml-3 rounded-md bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-ink-mute">{site.url}</span>
            </div>
            <div key={site.name} className="relative aspect-[16/11] overflow-hidden p-5 animate-fade sm:aspect-[16/10] sm:p-8" style={{ background: site.bg, color: site.ink }}>
                <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold tracking-[-0.01em]">{site.name}</span>
                    <span className="hidden gap-3 sm:flex">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-10 rounded" style={{ background: `${site.accent}40` }} />)}</span>
                </div>
                <div className="mt-[8%] grid grid-cols-5 items-center gap-5">
                    <div className="col-span-3">
                        <p className="font-[family-name:var(--font-display)] text-[clamp(1.1rem,2.5vw,2.3rem)] leading-[1.02] tracking-[-0.02em]">
                            {site.headline}<br /><span className="italic">{site.em}</span>
                        </p>
                        <div className="mt-4 h-1.5 w-4/5 rounded" style={{ background: `${site.accent}30` }} />
                        <div className="mt-2 h-1.5 w-3/5 rounded" style={{ background: `${site.accent}30` }} />
                        <button
                            type="button"
                            onClick={onTalk}
                            className="mt-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(0,0,0,.5)] transition-transform hover:scale-[1.03] sm:text-xs"
                            style={{ background: site.accent }}
                        >
                            <Mic size={12} /> {talkLabel}
                        </button>
                    </div>
                    <div className="col-span-2 aspect-[4/5] rounded-2xl shadow-[0_24px_40px_-24px_rgba(40,30,20,.6)]" style={{ background: site.photo }} />
                </div>
            </div>
        </div>
    );
}

export default function Industries({ t }) {
    const ind = t.industries;
    const { talk } = useDemo();
    const [tab, setTab] = useState(ind.tabs[0].id);
    const cur = ind.tabs.find((x) => x.id === tab) || ind.tabs[0];
    const startVoice = () => talk({ voice: true, from: 'dock', instructions: cur.instructions, who: cur.site.name });
    const ask = (text) => talk({ text, from: 'dock', instructions: cur.instructions, who: cur.site.name });

    return (
        <section id="industries" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-[13vh] sm:px-10">
            <div className="max-w-2xl">
                <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.4rem]">{ind.h2}</Reveal>
                <Reveal delay={80}><p className="mt-5 text-lg leading-relaxed text-ink-soft">{ind.p}</p></Reveal>
            </div>

            <div role="tablist" aria-label={ind.h2} className="mt-10 flex flex-wrap gap-2">
                {ind.tabs.map((x) => (
                    <button
                        key={x.id}
                        role="tab"
                        type="button"
                        aria-selected={tab === x.id}
                        onClick={() => setTab(x.id)}
                        className={`btn ${tab === x.id ? 'btn-primary' : 'btn-secondary'}`}
                    >
                        {x.label}
                    </button>
                ))}
            </div>

            <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
                <div key={cur.id} className="animate-fade lg:col-span-5">
                    <p className="text-sm text-ink-mute">{ind.handles}</p>
                    <ul className="mt-4 space-y-3">
                        {cur.handles.map((h) => (
                            <li key={h} className="flex items-start gap-3 text-[1.02rem] leading-snug text-ink">
                                <Check size={17} className="mt-0.5 shrink-0 text-ok" /> {h}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-8 text-sm text-ink-mute">{ind.sampleLabel}</p>
                    <div className="mt-3 space-y-2.5">
                        {cur.sample.map((s, i) => (
                            <div key={i} className={`flex ${s.who === 'agent' ? 'justify-start' : 'justify-end'}`}>
                                <p className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[0.92rem] leading-relaxed ${s.who === 'agent' ? 'rounded-tl-md border border-violet/25 bg-violet/[0.09] text-ink' : 'rounded-tr-md bg-white/[0.06] text-ink-soft'}`}>{s.text}</p>
                            </div>
                        ))}
                    </div>
                    <div className="mt-7 flex flex-wrap gap-2">
                        <button type="button" onClick={startVoice} className="btn btn-live"><Mic size={15} /> {cur.talk}</button>
                        <button type="button" onClick={() => ask(cur.sample[0].text)} className="btn btn-secondary"><MessageSquareText size={15} /> {cur.sample[0].text}</button>
                    </div>
                </div>
                <div className="lg:col-span-7">
                    <SitePreview site={cur.site} onTalk={startVoice} talkLabel={t.lang === 'es' ? 'Hablar con Mía' : 'Talk to Mia'} />
                    <p className="mt-3 text-sm text-ink-mute">{ind.note}</p>
                </div>
            </div>
        </section>
    );
}

'use client';
// Range: one agent, three doors. An asymmetric set that eases in, each block
// with its own small illustration of the channel (not a screenshot).
import { Globe, MessageCircle, PhoneCall, Play } from 'lucide-react';
import { Reveal } from '@/components/sites/Motion';

function Bars() {
    const h = [18, 34, 52, 30, 64, 40, 22, 58, 76, 44, 28, 60, 36, 20, 48, 70, 38, 24, 54, 32];
    return (
        <div aria-hidden className="flex h-28 items-center gap-[6px]">
            {[...h, ...h.slice().reverse()].map((v, i) => (
                <span
                    key={i}
                    className="min-w-[3px] flex-1 rounded-full bg-gradient-to-b from-white to-platinum/60 motion-safe:animate-[bar_1.6s_ease-in-out_infinite]"
                    style={{ height: `${v}%`, animationDelay: `${(i % 7) * 110}ms`, opacity: 0.35 + (v / 76) * 0.65 }}
                />
            ))}
        </div>
    );
}

export default function Channels() {
    return (
        <section className="relative mx-auto max-w-6xl px-6 py-[16vh] sm:px-10">
            <div className="max-w-2xl">
                <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.6rem]">
                    Wherever they reach you, it answers.
                </Reveal>
                <Reveal delay={80}>
                    <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
                        One agent, trained once on your business, picks up on every channel. It hears English or Spanish from the first words and replies in kind.
                    </p>
                </Reveal>
            </div>

            <div className="mt-14 grid gap-4 lg:grid-cols-12 lg:grid-rows-2">
                <Reveal className="panel flex flex-col justify-between overflow-hidden p-7 lg:col-span-7 lg:row-span-2 lg:p-9">
                    <div>
                        <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white/[0.04] text-ink"><PhoneCall size={18} /></span>
                        <h3 className="mt-6 text-2xl font-medium tracking-[-0.02em] text-ink">Voice, on your line and your site</h3>
                        <p className="mt-3 max-w-md leading-relaxed text-ink-soft">
                            Natural back-and-forth that copes with interruptions, and a written transcript of every conversation in your dashboard.
                        </p>
                    </div>
                    <div className="mt-10"><Bars /></div>
                </Reveal>

                <Reveal delay={70} className="panel overflow-hidden p-7 lg:col-span-5">
                    <div className="flex items-start justify-between gap-6">
                        <div>
                            <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white/[0.04] text-ink"><MessageCircle size={18} /></span>
                            <h3 className="mt-5 text-xl font-medium tracking-[-0.02em] text-ink">WhatsApp</h3>
                            <p className="mt-2 leading-relaxed text-ink-soft">Replies to messages, and answers voice notes with a voice note of its own.</p>
                        </div>
                        <div aria-hidden className="mt-1 hidden w-40 shrink-0 space-y-2 sm:block">
                            <div className="ml-auto w-fit rounded-xl rounded-tr-sm bg-white/[0.06] px-3 py-2 text-xs text-ink-soft">¿Abren el sábado?</div>
                            <div className="flex w-fit items-center gap-2 rounded-xl rounded-tl-sm border border-violet/25 bg-violet/[0.09] px-2.5 py-2">
                                <span className="grid h-5 w-5 place-items-center rounded-full bg-violet/30 text-ink"><Play size={9} fill="currentColor" /></span>
                                <span className="flex items-center gap-[2px]">{[5, 9, 13, 7, 11, 15, 8, 12, 6, 10].map((v, i) => <span key={i} className="w-[2px] rounded-full bg-ink/70" style={{ height: v }} />)}</span>
                                <span className="font-mono text-[10px] text-ink-mute">0:06</span>
                            </div>
                        </div>
                    </div>
                </Reveal>

                <Reveal delay={140} className="panel overflow-hidden p-7 lg:col-span-5">
                    <div className="flex items-start justify-between gap-6">
                        <div>
                            <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white/[0.04] text-ink"><Globe size={18} /></span>
                            <h3 className="mt-5 text-xl font-medium tracking-[-0.02em] text-ink">Your website</h3>
                            <p className="mt-2 leading-relaxed text-ink-soft">A talking button on every page. Visitors ask out loud and get a spoken answer.</p>
                        </div>
                        <div aria-hidden className="mt-1 hidden w-40 shrink-0 sm:block">
                            <div className="rounded-lg border border-line bg-white/[0.02] p-2">
                                <div className="mb-2 flex gap-1"><span className="h-1.5 w-1.5 rounded-full bg-white/15" /><span className="h-1.5 w-1.5 rounded-full bg-white/15" /><span className="h-1.5 w-1.5 rounded-full bg-white/15" /></div>
                                <div className="h-1.5 w-3/4 rounded bg-white/10" />
                                <div className="mt-1.5 h-1.5 w-1/2 rounded bg-white/10" />
                                <div className="mt-4 flex justify-end"><span className="rounded-full bg-violet/80 px-2 py-1 text-[9px] font-semibold text-white">Talk to us</span></div>
                            </div>
                        </div>
                    </div>
                </Reveal>
            </div>
        </section>
    );
}

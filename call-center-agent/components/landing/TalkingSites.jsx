'use client';
// Substance: the website builder. A plain page wipes into one that talks,
// driven by the section crossing the screen. Drawn as a schematic, not a
// screenshot of anyone's real site.
import { useRef } from 'react';
import { Mic } from 'lucide-react';
import { Reveal } from '@/components/sites/Motion';
import { useScrollProgress } from './scroll';

function Skeleton({ live }) {
    return (
        <div className={`absolute inset-0 p-5 sm:p-8 ${live ? 'bg-[#f3efe8]' : 'bg-[#1a1a20]'}`}>
            <div className="flex items-center justify-between">
                <div className={`h-2.5 w-24 rounded ${live ? 'bg-[#1f3b33]' : 'bg-white/15'}`} />
                <div className="flex gap-3">
                    {[0, 1, 2].map((i) => <div key={i} className={`h-2 w-10 rounded ${live ? 'bg-[#1f3b33]/30' : 'bg-white/10'}`} />)}
                </div>
            </div>
            {live ? (
                <div className="mt-[9%] grid grid-cols-5 items-center gap-6">
                    <div className="col-span-3">
                        <p className="font-[family-name:var(--font-display)] text-[clamp(1.1rem,2.6vw,2.4rem)] leading-[1.02] tracking-[-0.02em] text-[#16241f]">
                            Gentle dentistry,<br /><span className="italic">open late.</span>
                        </p>
                        <div className="mt-4 h-2 w-4/5 rounded bg-[#1f3b33]/20" />
                        <div className="mt-2 h-2 w-3/5 rounded bg-[#1f3b33]/20" />
                        <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#2e5b4c] px-3 py-1.5 text-[10px] font-semibold text-white sm:text-xs">
                            <Mic size={12} /> Talk to Mia
                        </div>
                    </div>
                    <div className="col-span-2 aspect-[4/5] rounded-2xl bg-[radial-gradient(circle_at_40%_35%,#ffffff,#d7cfc2_45%,#b7ab9a)] shadow-[0_24px_40px_-24px_rgba(40,30,20,.6)]" />
                </div>
            ) : (
                <div className="mt-[9%] space-y-3">
                    <div className="h-4 w-1/2 rounded bg-white/12" />
                    <div className="h-4 w-1/3 rounded bg-white/12" />
                    <div className="mt-6 h-2 w-2/3 rounded bg-white/8" />
                    <div className="h-2 w-1/2 rounded bg-white/8" />
                    <div className="mt-6 grid grid-cols-3 gap-3">
                        {[0, 1, 2].map((i) => <div key={i} className="aspect-[4/3] rounded-lg bg-white/6" />)}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function TalkingSites() {
    const ref = useRef(null);
    useScrollProgress(ref, { mode: 'pass' });
    const wipe = 'clamp(0, calc((var(--p) - 0.28) * 2.8), 1)';

    return (
        <section ref={ref} className="relative mx-auto max-w-6xl px-6 py-[14vh] sm:px-10" style={{ '--p': 0 }}>
            <div className="grid items-center gap-12 lg:grid-cols-12">
                {/* the page, before and after */}
                <div className="lg:col-span-7" aria-hidden>
                    <div className="panel overflow-hidden p-0">
                        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
                            <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
                            <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
                            <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
                            <span className="ml-3 rounded-md bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-ink-mute">yourbusiness.com</span>
                        </div>
                        <div className="relative aspect-[16/10]">
                            <Skeleton live={false} />
                            <div className="absolute inset-0" style={{ clipPath: `inset(0 calc((1 - ${wipe}) * 100%) 0 0)` }}>
                                <Skeleton live />
                                {/* the talk bubble arrives after the wipe */}
                                <div
                                    className="absolute bottom-4 right-4 max-w-[60%] rounded-2xl rounded-br-md bg-white px-3 py-2 text-[11px] leading-snug text-[#16241f] shadow-[0_12px_30px_-12px_rgba(0,0,0,.45)] sm:bottom-6 sm:right-6 sm:text-xs"
                                    style={{ opacity: 'clamp(0, calc((var(--p) - 0.62) * 6), 1)', transform: 'translate3d(0, calc((1 - clamp(0, calc((var(--p) - 0.62) * 6), 1)) * 10px), 0)' }}
                                >
                                    Hi, I&apos;m Mia. Want me to find you a time this week?
                                </div>
                            </div>
                            {/* the wipe's edge */}
                            <div
                                className="absolute inset-y-0 w-px bg-white/80 shadow-[0_0_0_1px_rgba(255,255,255,.08)]"
                                style={{ left: `calc(${wipe} * 100%)`, opacity: `calc(min(${wipe} * 20, (1 - ${wipe}) * 20))` }}
                            />
                        </div>
                    </div>
                </div>

                {/* copy, trailing */}
                <div className="lg:col-span-5">
                    <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.4rem]">
                        Paste a link. Get a website that <span className="italic">talks.</span>
                    </Reveal>
                    <Reveal delay={80}>
                        <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                            The builder reads the business&apos;s current site, writes a new one from the facts it finds, renders the photos, and puts the agent one tap away.
                        </p>
                        <p className="mt-4 leading-relaxed text-ink-mute">
                            Anything it can&apos;t confirm stays empty for you to fill in. It never makes up an address, a price or a promise.
                        </p>
                    </Reveal>
                </div>
            </div>
        </section>
    );
}

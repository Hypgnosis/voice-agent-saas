'use client';
// Tension, kept quiet: a customer reaches out three ways after closing and
// nobody answers. The next act answers the same customer a minute later.
import { Globe, MessageCircle, PhoneMissed } from 'lucide-react';
import { Kinetic, Reveal } from '@/components/sites/Motion';

const ICON = { whatsapp: MessageCircle, web: Globe, phone: PhoneMissed };

export default function MissedCall({ t }) {
    const m = t.missed;
    return (
        <section className="relative mx-auto max-w-6xl px-6 pb-[12vh] pt-[16vh] sm:px-10">
            <div className="grid items-center gap-12 lg:grid-cols-12">
                <div className="lg:col-span-6">
                    <Reveal className="font-mono text-sm text-ink-mute num">{m.time}</Reveal>
                    <Kinetic as="h2" text={m.h2} className="display mt-5 text-[2.4rem] leading-[1.04] text-ink sm:text-[3.8rem]" />
                    <Reveal delay={120}>
                        <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">{m.after}</p>
                    </Reveal>
                </div>
                <ol className="space-y-3 lg:col-span-6">
                    {m.attempts.map((a, i) => {
                        const Icon = ICON[a.kind] || Globe;
                        return (
                            <Reveal as="li" key={a.kind} delay={i * 140} className="panel-flat flex items-center gap-4 px-4 py-3.5 sm:px-5">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.03] text-ink-soft"><Icon size={17} /></span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[0.95rem] text-ink">{a.label}</p>
                                    <p className="text-sm text-ink-mute">{a.state}</p>
                                </div>
                                <span className="font-mono text-xs text-ink-mute num">{a.time}</span>
                                <span className="dot bg-bad/80" aria-hidden />
                            </Reveal>
                        );
                    })}
                </ol>
            </div>
        </section>
    );
}

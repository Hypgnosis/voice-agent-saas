'use client';
import { Check, FileCheck, KeyRound, Lock, Shield } from 'lucide-react';
import { Reveal } from '@/components/sites/Motion';

const TRUST_POINTS = [
    { icon: Lock, title: 'Every client sealed off', desc: 'Each request is authenticated and scoped to its own business. No client can ever see another client’s data.' },
    { icon: KeyRound, title: 'Encrypted credentials', desc: 'API keys and access tokens are encrypted at rest with AES-256. Nothing sensitive is ever sent to the browser.' },
    { icon: Shield, title: 'Bring your own keys', desc: 'Run the AI and messaging under your own Google and Meta accounts. Your usage, your data, your bill.' },
    { icon: FileCheck, title: 'HIPAA-ready tier', desc: 'A signed-BAA configuration on Vertex AI for healthcare and other regulated clients.' },
];

export function Trust() {
    return (
        <section className="relative mx-auto max-w-6xl px-6 py-[14vh] sm:px-10">
            <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-4">
                    <Reveal as="h2" className="display text-[2.2rem] leading-[1.05] text-ink sm:text-[3rem] lg:sticky lg:top-28">
                        Built to hold other people&apos;s secrets.
                    </Reveal>
                </div>
                <dl className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:col-span-8">
                    {TRUST_POINTS.map(({ icon: Icon, title, desc }, i) => (
                        <Reveal key={title} delay={i * 60} className="border-t border-line pt-6">
                            <dt className="flex items-center gap-3 text-[1.05rem] font-medium text-ink">
                                <Icon size={17} className="text-ink-soft" /> {title}
                            </dt>
                            <dd className="mt-3 leading-relaxed text-ink-soft">{desc}</dd>
                        </Reveal>
                    ))}
                </dl>
            </div>
        </section>
    );
}

const TIERS = {
    starter: {
        name: 'Starter', price: '$249', tagline: 'Try it with real customers, fast.',
        features: ['1 AI agent (voice and WhatsApp)', 'Platform-managed AI keys', 'Up to 500 conversations a month', 'Cal.com booking integration', 'Email support'],
    },
    pro: {
        name: 'Pro', price: '$599', tagline: 'For businesses running this for real.',
        features: ['Up to 5 AI agents', 'Bring your own Gemini and WhatsApp keys, with no conversation caps', 'Cal.com booking integration', 'Custom knowledge base and voice personality', 'Priority support'],
    },
    enterprise: {
        name: 'Enterprise', price: 'Custom', tagline: 'Healthcare and regulated industries.',
        features: ['Unlimited agents', 'HIPAA-ready compliance tier (Vertex AI and a signed BAA)', 'Dedicated onboarding and SLA', 'Dedicated account manager', 'Custom integrations'],
    },
};

function Features({ list, cols }) {
    return (
        <ul className={`grid gap-x-8 gap-y-3 ${cols ? 'sm:grid-cols-2' : ''}`}>
            {list.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-[0.94rem] leading-snug text-ink-soft">
                    <Check size={16} className="mt-0.5 shrink-0 text-ink" /> {f}
                </li>
            ))}
        </ul>
    );
}

export function Pricing() {
    const { starter, pro, enterprise } = TIERS;
    return (
        <section id="pricing" className="relative mx-auto max-w-6xl scroll-mt-24 px-6 py-[14vh] sm:px-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.6rem]">Pricing</Reveal>
                <Reveal delay={60}>
                    <p className="max-w-sm text-ink-soft">Every plan can run on its own AI keys, so inference costs grow with your clients, not against your margin.</p>
                </Reveal>
            </div>

            {/* Pro leads; the other two sit beneath it */}
            <Reveal className="relative mt-12 overflow-hidden rounded-[22px] p-px" style={{ background: 'linear-gradient(140deg, rgba(255,255,255,.55), rgba(255,255,255,.08) 35%, rgba(157,125,255,.45) 70%, rgba(255,255,255,.12))' }}>
                <div className="grid gap-10 rounded-[21px] bg-[linear-gradient(180deg,#121218,#0c0c11)] p-7 sm:p-10 lg:grid-cols-12">
                    <div className="lg:col-span-5">
                        <div className="flex items-center gap-3">
                            <h3 className="text-xl font-medium text-ink">{pro.name}</h3>
                            <span className="chip border-violet/30 text-violet">Most popular</span>
                        </div>
                        <p className="mt-1.5 text-ink-mute">{pro.tagline}</p>
                        <p className="mt-8 flex items-baseline gap-1.5">
                            <span className="display text-6xl text-ink num">{pro.price}</span>
                            <span className="text-ink-mute">/ month</span>
                        </p>
                        <a href="#demo" className="btn btn-primary btn-lg mt-8">Book a demo</a>
                    </div>
                    <div className="lg:col-span-7 lg:border-l lg:border-line lg:pl-10">
                        <Features list={pro.features} cols />
                    </div>
                </div>
            </Reveal>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[starter, enterprise].map((t, i) => (
                    <Reveal key={t.name} delay={i * 70} className="panel flex flex-col p-7 sm:p-8">
                        <div className="flex items-baseline justify-between gap-4">
                            <div>
                                <h3 className="text-lg font-medium text-ink">{t.name}</h3>
                                <p className="mt-1 text-sm text-ink-mute">{t.tagline}</p>
                            </div>
                            <p className="shrink-0 text-right">
                                <span className="display text-4xl text-ink num">{t.price}</span>
                                {t.price !== 'Custom' && <span className="ml-1 text-sm text-ink-mute">/ month</span>}
                            </p>
                        </div>
                        <div className="my-7 h-px bg-line" />
                        <div className="flex-1"><Features list={t.features} /></div>
                        <a href="#demo" className="btn btn-secondary mt-8 self-start">Book a demo</a>
                    </Reveal>
                ))}
            </div>
        </section>
    );
}

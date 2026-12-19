'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Globe, Loader2 } from 'lucide-react';
import { Wordmark } from '@/components/brand/Brand';
import { Reveal } from '@/components/sites/Motion';
import { COPY } from './copy';
import { DemoDock, DemoProvider } from './Demo';
import Hero from './Hero';
import MissedCall from './MissedCall';
import SampleCall from './SampleCall';
import Channels from './Channels';
import Industries from './Industries';
import { Faq, Pricing, Roi, Trust } from './TrustPricing';
import CrownClose from './CrownClose';

const subscribeScroll = (cb) => {
    window.addEventListener('scroll', cb, { passive: true });
    return () => window.removeEventListener('scroll', cb);
};

function Nav({ t }) {
    const solid = useSyncExternalStore(subscribeScroll, () => window.scrollY > 24, () => false);
    const n = t.nav;
    return (
        <header className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-300 ${solid ? 'border-line bg-canvas/75 backdrop-blur-xl' : 'border-transparent'}`}>
            <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-10">
                <Link href={t.lang === 'es' ? '/es' : '/'} aria-label={n.home}><Wordmark size={26} /></Link>
                <div className="flex items-center gap-0.5 sm:gap-1.5">
                    <a href="#pricing" className="btn btn-ghost btn-sm hidden md:inline-flex">{n.pricing}</a>
                    <a href="#faq" className="btn btn-ghost btn-sm hidden md:inline-flex">{n.faq}</a>
                    <Link href={n.switchHref} hrefLang={t.lang === 'es' ? 'en' : 'es'} className="btn btn-ghost btn-sm" aria-label={n.switchLabel}>
                        <Globe size={14} /> <span className="hidden sm:inline">{n.switchLabel}</span><span className="sm:hidden">{t.lang === 'es' ? 'EN' : 'ES'}</span>
                    </Link>
                    <Link href="/portal" className="btn btn-ghost btn-sm hidden sm:inline-flex">{n.signIn}</Link>
                    <a href="#demo" className="btn btn-primary btn-sm">{n.cta}</a>
                </div>
            </nav>
        </header>
    );
}

function DemoForm({ t }) {
    const f = t.form;
    const [form, setForm] = useState({ name: '', email: '', company: '', type: '', message: '' });
    const [status, setStatus] = useState('idle');
    const [error, setError] = useState('');
    const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        setStatus('submitting');
        setError('');
        const message = [form.type && `${f.type}: ${form.type}`, form.message].filter(Boolean).join('\n');
        try {
            const res = await fetch('/api/demo-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: form.name, email: form.email, company: form.company, message }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setStatus('success');
                setForm({ name: '', email: '', company: '', type: '', message: '' });
            } else {
                setStatus('error');
                setError(data.error || f.error);
            }
        } catch {
            setStatus('error');
            setError(f.network);
        }
    };

    return (
        <section id="demo" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 pb-[14vh] pt-[8vh] sm:px-10">
            <span id="book" className="absolute -top-20" aria-hidden />
            <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                    <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.4rem]">{f.h2}</Reveal>
                    <Reveal delay={60}><p className="mt-5 max-w-sm text-lg leading-relaxed text-ink-soft">{f.p}</p></Reveal>
                </div>
                <div className="panel p-6 sm:p-8 lg:col-span-7">
                    {status === 'success' ? (
                        <div className="py-12 text-center animate-rise" role="status">
                            <CheckCircle2 size={36} className="mx-auto text-ok" />
                            <h3 className="mt-4 text-xl font-medium text-ink">{f.okTitle}</h3>
                            <p className="mt-2 text-ink-soft">{f.okBody}</p>
                        </div>
                    ) : (
                        <form onSubmit={submit} className="space-y-5">
                            <div className="grid gap-5 sm:grid-cols-2">
                                <label className="block"><span className="field-label">{f.name}</span><input required autoComplete="name" value={form.name} onChange={set('name')} className="field" /></label>
                                <label className="block"><span className="field-label">{f.company}</span><input required autoComplete="organization" value={form.company} onChange={set('company')} className="field" /></label>
                            </div>
                            <div className="grid gap-5 sm:grid-cols-2">
                                <label className="block"><span className="field-label">{f.email}</span><input required type="email" autoComplete="email" value={form.email} onChange={set('email')} className="field" /></label>
                                <label className="block">
                                    <span className="field-label">{f.type}</span>
                                    <select value={form.type} onChange={set('type')} className="field">
                                        <option value="">-</option>
                                        {f.types.map((x) => <option key={x} value={x}>{x}</option>)}
                                    </select>
                                </label>
                            </div>
                            <label className="block">
                                <span className="field-label">{f.message} <span className="text-ink-mute">{f.optional}</span></span>
                                <textarea rows={3} value={form.message} onChange={set('message')} className="field resize-none" placeholder={f.placeholder} />
                            </label>
                            {status === 'error' && (
                                <p role="alert" className="flex items-center gap-2 rounded-xl border border-bad/25 bg-bad/10 px-3 py-2 text-sm text-bad"><AlertTriangle size={15} /> {error}</p>
                            )}
                            <button type="submit" disabled={status === 'submitting'} className="btn btn-primary btn-lg w-full sm:w-auto">
                                {status === 'submitting' ? f.sending : f.submit}
                                {status === 'submitting' ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </section>
    );
}

function Footer({ t }) {
    const ft = t.footer;
    return (
        <footer className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-10">
                <div>
                    <Wordmark size={24} />
                    <p className="mt-3 text-sm text-ink-mute">
                        {ft.built} <a href="https://high-archy.tech" target="_blank" rel="noopener noreferrer" className="text-ink-soft underline decoration-line-strong underline-offset-4 hover:text-ink">High ArchyTech</a>
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                    <a href="#pricing" className="btn btn-ghost btn-sm">{ft.pricing}</a>
                    <a href="#faq" className="btn btn-ghost btn-sm">{ft.faq}</a>
                    <Link href="/portal" className="btn btn-ghost btn-sm">{ft.signIn}</Link>
                    <Link href={t.nav.switchHref} className="btn btn-ghost btn-sm">{t.nav.switchLabel}</Link>
                </div>
            </div>
        </footer>
    );
}

export default function Landing({ lang = 'en' }) {
    const t = COPY[lang] || COPY.en;

    useEffect(() => {
        document.documentElement.lang = t.lang;
        // Deep links (#demo, #book, #pricing...) land after the tall sections have laid out.
        const hash = window.location.hash.slice(1);
        if (!hash) return undefined;
        const id = setTimeout(() => document.getElementById(hash)?.scrollIntoView({ block: 'start' }), 350);
        return () => clearTimeout(id);
    }, [t.lang]);

    return (
        <DemoProvider t={t}>
            <main className="relative overflow-x-clip bg-canvas text-ink">
                <div className="grain" aria-hidden />
                <Nav t={t} />
                <Hero />
                <MissedCall t={t} />
                <SampleCall t={t} />
                <Channels t={t} />
                <Industries t={t} />
                <Roi t={t} />
                <Trust t={t} />
                <Pricing t={t} />
                <Faq t={t} />
                <CrownClose t={t} />
                <DemoForm t={t} />
                <Footer t={t} />
            </main>
            <DemoDock />
        </DemoProvider>
    );
}

'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, X } from 'lucide-react';
import { CrownMark, Wordmark } from '@/components/brand/Brand';
import { Reveal } from '@/components/sites/Motion';
import Hero from './Hero';
import MissedCall from './MissedCall';
import SampleCall from './SampleCall';
import Channels from './Channels';
import TalkingSites from './TalkingSites';
import { Pricing, Trust } from './TrustPricing';
import CrownClose from './CrownClose';

const subscribeScroll = (cb) => {
    window.addEventListener('scroll', cb, { passive: true });
    return () => window.removeEventListener('scroll', cb);
};

function Nav() {
    const solid = useSyncExternalStore(subscribeScroll, () => window.scrollY > 24, () => false);
    return (
        <header
            className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-300 ${
                solid ? 'border-line bg-canvas/75 backdrop-blur-xl' : 'border-transparent'
            }`}
        >
            <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-10">
                <Link href="/" aria-label="Sovereign Agent, home"><Wordmark size={26} /></Link>
                <div className="flex items-center gap-1 sm:gap-2">
                    <a href="#pricing" className="btn btn-ghost btn-sm hidden sm:inline-flex">Pricing</a>
                    <Link href="/portal" className="btn btn-ghost btn-sm">Sign in</Link>
                    <a href="#demo" className="btn btn-primary btn-sm">Book a demo</a>
                </div>
            </nav>
        </header>
    );
}

function DemoForm() {
    const [form, setForm] = useState({ name: '', email: '', company: '', message: '' });
    const [status, setStatus] = useState('idle');
    const [error, setError] = useState('');
    const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        setStatus('submitting');
        setError('');
        try {
            const res = await fetch('/api/demo-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setStatus('success');
                setForm({ name: '', email: '', company: '', message: '' });
            } else {
                setStatus('error');
                setError(data.error || 'Something went wrong. Please try again.');
            }
        } catch {
            setStatus('error');
            setError('Network error. Please try again.');
        }
    };

    return (
        <section id="demo" className="relative mx-auto max-w-6xl scroll-mt-16 px-6 pb-[14vh] pt-[8vh] sm:px-10">
            <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                    <Reveal as="h2" className="display text-[2.4rem] leading-[1.04] text-ink sm:text-[3.4rem]">Book a demo</Reveal>
                    <Reveal delay={60}>
                        <p className="mt-5 max-w-sm text-lg leading-relaxed text-ink-soft">
                            Tell us about your business. We&apos;ll reach out within 24 hours to set up a walkthrough with your own agent.
                        </p>
                    </Reveal>
                </div>
                <Reveal delay={100} className="panel p-6 sm:p-8 lg:col-span-7">
                    {status === 'success' ? (
                        <div className="py-12 text-center animate-rise">
                            <CheckCircle2 size={36} className="mx-auto text-ok" />
                            <h3 className="mt-4 text-xl font-medium text-ink">Request received</h3>
                            <p className="mt-2 text-ink-soft">We&apos;ll be in touch within 24 hours.</p>
                        </div>
                    ) : (
                        <form onSubmit={submit} className="space-y-5">
                            <div className="grid gap-5 sm:grid-cols-2">
                                <label className="block">
                                    <span className="field-label">Name</span>
                                    <input required autoComplete="name" value={form.name} onChange={set('name')} className="field" />
                                </label>
                                <label className="block">
                                    <span className="field-label">Company</span>
                                    <input required autoComplete="organization" value={form.company} onChange={set('company')} className="field" />
                                </label>
                            </div>
                            <label className="block">
                                <span className="field-label">Email</span>
                                <input required type="email" autoComplete="email" value={form.email} onChange={set('email')} className="field" />
                            </label>
                            <label className="block">
                                <span className="field-label">What should it handle? <span className="text-ink-mute">(optional)</span></span>
                                <textarea rows={3} value={form.message} onChange={set('message')} className="field resize-none" placeholder="Calls after hours, WhatsApp bookings, a new website…" />
                            </label>
                            {status === 'error' && (
                                <p className="flex items-center gap-2 rounded-xl border border-bad/25 bg-bad/10 px-3 py-2 text-sm text-bad">
                                    <AlertTriangle size={15} /> {error}
                                </p>
                            )}
                            <button type="submit" disabled={status === 'submitting'} className="btn btn-primary btn-lg w-full sm:w-auto">
                                {status === 'submitting' ? 'Sending' : 'Book a demo'}
                                {status === 'submitting' ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                            </button>
                        </form>
                    )}
                </Reveal>
            </div>
        </section>
    );
}

function AgentModal({ open, onClose }) {
    const closeRef = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        closeRef.current?.focus();
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [open, onClose]);
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm animate-fade sm:items-center sm:p-6" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Talk to Sovereign Agent"
                className="panel flex h-[min(680px,88svh)] w-full max-w-lg flex-col overflow-hidden bg-surface animate-rise"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <span className="flex items-center gap-2 text-sm text-ink"><CrownMark size={18} /> Sovereign Agent <span className="chip ml-1"><span className="dot bg-ok" /> Live</span></span>
                    <button ref={closeRef} type="button" onClick={onClose} className="btn btn-ghost btn-icon" aria-label="Close"><X size={18} /></button>
                </div>
                <iframe src="/embed/sovereign-agent" className="w-full flex-1 border-0" allow="microphone; autoplay" title="Sovereign Agent" />
            </div>
        </div>
    );
}

function Footer() {
    return (
        <footer className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-10">
                <div>
                    <Wordmark size={24} />
                    <p className="mt-3 text-sm text-ink-mute">
                        Built by <a href="https://high-archy.tech" target="_blank" rel="noopener noreferrer" className="text-ink-soft underline decoration-line-strong underline-offset-4 hover:text-ink">High ArchyTech</a>
                    </p>
                </div>
                <div className="flex items-center gap-1">
                    <a href="#pricing" className="btn btn-ghost btn-sm">Pricing</a>
                    <Link href="/portal" className="btn btn-ghost btn-sm">Sign in</Link>
                    <a href="#demo" className="btn btn-ghost btn-sm">Book a demo</a>
                </div>
            </div>
        </footer>
    );
}

export default function Landing() {
    const [talking, setTalking] = useState(false);
    const openTalk = useCallback(() => setTalking(true), []);
    const closeTalk = useCallback(() => setTalking(false), []);
    return (
        <main className="relative overflow-x-clip bg-canvas text-ink">
            <div className="grain" aria-hidden />
            <Nav />
            <Hero onTalk={openTalk} />
            <MissedCall />
            <SampleCall />
            <Channels />
            <TalkingSites />
            <Trust />
            <Pricing />
            <CrownClose onTalk={openTalk} />
            <DemoForm />
            <Footer />
            <AgentModal open={talking} onClose={closeTalk} />
        </main>
    );
}

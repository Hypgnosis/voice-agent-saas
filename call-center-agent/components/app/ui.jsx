'use client';
// Small building blocks shared by the dashboards and the website builder.
import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';
import { CrownMark } from '@/components/brand/Brand';

export function Section({ title, description, icon: Icon, actions, children, className = '' }) {
    return (
        <section className={`panel p-5 sm:p-6 ${className}`}>
            {(title || actions) && (
                <header className="mb-5 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        {Icon && (
                            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-white/[0.03] text-ink-soft">
                                <Icon size={15} />
                            </span>
                        )}
                        <div>
                            <h3 className="text-[0.95rem] font-medium text-ink">{title}</h3>
                            {description && <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-ink-mute">{description}</p>}
                        </div>
                    </div>
                    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
                </header>
            )}
            {children}
        </section>
    );
}

export function Field({ label, hint, children, className = '' }) {
    return (
        <label className={`block ${className}`}>
            {label && <span className="field-label">{label}</span>}
            {children}
            {hint && <span className="field-hint block">{hint}</span>}
        </label>
    );
}

// An input with a leading icon (used for IDs, keys and phone numbers).
export function IconInput({ icon: Icon, mono = false, className = '', ...props }) {
    return (
        <span className="relative block">
            {Icon && <Icon size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />}
            <input {...props} className={`field ${Icon ? 'pl-9' : ''} ${mono ? 'field-mono' : ''} ${className}`} />
        </span>
    );
}

// "Saved / not saved" status for encrypted secrets.
export function SecretStatus({ configured, children }) {
    return (
        <span className="field-hint flex items-start gap-1.5">
            <span className={`dot mt-[5px] ${configured ? 'bg-ok' : 'bg-ink-mute/60'}`} />
            <span>{children}</span>
        </span>
    );
}

export function StatusPill({ active, onLabel = 'Live', offLabel = 'Paused' }) {
    return (
        <span className={`chip ${active ? 'border-ok/25 text-ok' : 'text-ink-mute'}`}>
            <span className={`dot ${active ? 'bg-ok shadow-[0_0_0_3px_rgba(94,230,160,.15)]' : 'bg-ink-mute'}`} />
            {active ? onLabel : offLabel}
        </span>
    );
}

export function Tabs({ tabs, value, onChange }) {
    return (
        <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]">
            {tabs.map((t) => {
                const on = value === t.id;
                return (
                    <button
                        key={t.id}
                        role="tab"
                        type="button"
                        aria-selected={on}
                        onClick={() => onChange(t.id)}
                        className={`relative -mb-px flex h-11 shrink-0 items-center gap-2 px-3 text-sm ${on ? 'text-ink' : 'text-ink-mute hover:text-ink-soft'}`}
                    >
                        {t.icon && <t.icon size={15} />}
                        {t.label}
                        {t.badge ? <span className="rounded-full bg-warn/15 px-1.5 text-[10px] font-semibold text-warn num">{t.badge}</span> : null}
                        <span className={`absolute inset-x-2 bottom-0 h-px ${on ? 'bg-ink' : 'bg-transparent'}`} />
                    </button>
                );
            })}
        </div>
    );
}

export function Stat({ label, value, hint, tone }) {
    return (
        <div className="panel-flat p-4">
            <p className="text-[0.75rem] text-ink-mute">{label}</p>
            <p className={`mt-1.5 text-2xl font-medium tracking-[-0.02em] num ${tone === 'warn' ? 'text-warn' : 'text-ink'}`}>{value}</p>
            {hint && <p className="mt-1 text-[0.75rem] text-ink-mute">{hint}</p>}
        </div>
    );
}

export function EmptyState({ icon: Icon, title, body, action }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            {Icon && (
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-white/[0.03] text-ink-soft">
                    <Icon size={20} />
                </span>
            )}
            <p className="mt-4 font-medium text-ink">{title}</p>
            {body && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-mute">{body}</p>}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

export function useToast() {
    const [toast, setToast] = useState(null);
    const timer = useRef(null);
    const show = useCallback((message, type = 'success') => {
        setToast({ message, type, id: Date.now() });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setToast(null), 4200);
    }, []);
    const node = toast ? (
        <div className="fixed bottom-5 left-1/2 z-[80] -translate-x-1/2 px-4" role="status" aria-live="polite">
            <div key={toast.id} className={`panel flex items-center gap-3 bg-raised px-4 py-3 text-sm animate-rise ${toast.type === 'error' ? 'text-bad' : 'text-ink'}`}>
                {toast.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} className="text-ok" />}
                <span>{toast.message}</span>
                <button type="button" onClick={() => setToast(null)} className="ml-1 text-ink-mute hover:text-ink" aria-label="Dismiss"><X size={14} /></button>
            </div>
        </div>
    ) : null;
    return [show, node];
}

// Full-screen states before a dashboard can render.
export function GateScreen({ state, title, body, href = '/portal', cta = 'Sign in' }) {
    return (
        <main className="relative grid min-h-[100svh] place-items-center bg-canvas px-6 text-ink">
            <Link href="/" className="btn btn-ghost btn-sm absolute left-4 top-4"><ArrowLeft size={15} /> Home</Link>
            {state === 'checking' ? (
                <div className="flex flex-col items-center gap-4 text-ink-mute animate-fade">
                    <CrownMark size={44} />
                    <Loader2 size={18} className="animate-spin" />
                </div>
            ) : (
                <div className="flex max-w-sm flex-col items-center text-center animate-rise">
                    <span className="grid h-14 w-14 place-items-center rounded-2xl border border-line bg-white/[0.03] text-ink-soft"><ShieldAlert size={24} /></span>
                    <h1 className="display mt-6 text-3xl">{title}</h1>
                    <p className="mt-2 text-sm leading-relaxed text-ink-mute">{body}</p>
                    <Link href={href} className="btn btn-primary mt-7">{cta}</Link>
                </div>
            )}
        </main>
    );
}

export function SaveBar({ visible, saving, onSave, onDiscard, label = 'You have unsaved changes' }) {
    return (
        <div
            className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"
            style={{ opacity: visible ? 1 : 0, transform: visible ? 'none' : 'translate3d(0,12px,0)', transition: 'opacity 200ms ease-out, transform 260ms cubic-bezier(.23,1,.32,1)' }}
        >
            <div className={`panel flex items-center gap-3 bg-raised py-2 pl-4 pr-2 ${visible ? 'pointer-events-auto' : ''}`}>
                <span className="text-sm text-ink-soft">{label}</span>
                {onDiscard && <button type="button" onClick={onDiscard} className="btn btn-ghost btn-sm">Discard</button>}
                <button type="button" onClick={onSave} disabled={saving} className="btn btn-primary btn-sm">
                    {saving && <Loader2 size={14} className="animate-spin" />} {saving ? 'Saving' : 'Save changes'}
                </button>
            </div>
        </div>
    );
}

export const TIMEZONES = [
    ['America/Merida', 'Mérida (CST)'],
    ['America/Mexico_City', 'Mexico City'],
    ['America/Bogota', 'Bogotá (COT)'],
    ['America/New_York', 'New York (ET)'],
    ['America/Chicago', 'Chicago (CT)'],
    ['America/Los_Angeles', 'Los Angeles (PT)'],
];

export function timeAgo(iso) {
    if (!iso) return '';
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
    return new Date(iso).toLocaleDateString();
}

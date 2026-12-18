'use client';
// Dashboard frame: a quiet sidebar (brand, navigation, account) and the work
// area. On phones the sidebar becomes a drawer behind a top bar.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LogOut, Menu, X } from 'lucide-react';
import { Wordmark } from '@/components/brand/Brand';

function initials(email = '') {
    const name = email.split('@')[0] || '?';
    const parts = name.split(/[._-]+/).filter(Boolean);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

export function NavItem({ icon: Icon, label, active, onClick, href, count, dot }) {
    const cls = `group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm ${
        active ? 'bg-white/[0.07] text-ink' : 'text-ink-soft hover:bg-white/[0.04] hover:text-ink'
    }`;
    const inner = (
        <>
            {Icon && <Icon size={16} className={active ? 'text-ink' : 'text-ink-mute group-hover:text-ink-soft'} />}
            {dot && <span className={`dot ${dot}`} />}
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {count != null && <span className="text-xs text-ink-mute num">{count}</span>}
        </>
    );
    return href ? <Link href={href} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

export default function AppShell({ sidebar, children, email, onSignOut, subtitle }) {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => e.key === 'Escape' && setOpen(false);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const side = (
        <div className="flex h-full flex-col">
            <div className="flex h-16 items-center justify-between px-4">
                <Link href="/" aria-label="Sovereign Agent home"><Wordmark size={24} sub={subtitle} /></Link>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-icon lg:hidden" aria-label="Close menu"><X size={18} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4" onClick={(e) => { if (e.target.closest('button,a')) setOpen(false); }}>
                {sidebar}
            </div>
            <div className="border-t border-line p-3">
                <div className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong bg-[linear-gradient(180deg,#2a2a33,#17171d)] text-[11px] font-semibold text-ink-soft">
                        {initials(email)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[0.8125rem] text-ink-soft">{email}</span>
                    {onSignOut && (
                        <button type="button" onClick={onSignOut} className="btn btn-ghost btn-icon btn-sm" aria-label="Sign out" title="Sign out"><LogOut size={15} /></button>
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-[100svh] bg-canvas text-ink lg:grid lg:grid-cols-[272px_1fr]">
            <aside className="sticky top-0 hidden h-[100svh] border-r border-line bg-[linear-gradient(180deg,#0c0c11,#09090c)] lg:block">{side}</aside>

            {/* phones: top bar + drawer */}
            <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-3 backdrop-blur-xl lg:hidden">
                <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost btn-icon" aria-label="Open menu"><Menu size={18} /></button>
                <Link href="/"><Wordmark size={22} /></Link>
                <span className="w-9" />
            </div>
            {open && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <div className="absolute inset-0 bg-black/60 animate-fade" onClick={() => setOpen(false)} />
                    <div className="absolute inset-y-0 left-0 w-[86vw] max-w-[300px] border-r border-line bg-surface animate-rise">{side}</div>
                </div>
            )}

            <main className="min-w-0">{children}</main>
        </div>
    );
}

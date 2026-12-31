'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, X } from 'lucide-react';
import { LABELS } from '@/lib/sites/schema';

export const TALK_EVENT = 'site-talk:open';

// Any "Talk" call-to-action on the page opens the widget through this event.
export function TalkButton({ children, className, style, disabled }) {
    return (
        <button
            type="button"
            className={className}
            style={style}
            onClick={() => { if (!disabled) window.dispatchEvent(new Event(TALK_EVENT)); }}
        >
            {children}
        </button>
    );
}

// Floating voice assistant for a generated site. The assistant itself is the
// existing /embed/[slug] voice agent, loaded in an iframe only after the
// visitor opens the panel, so page views don't mint voice tokens.
// `quiet`: no nudge bubble (the Cinematic template shows its own concierge card).
// `origin`: where the voice agent lives when the site is hosted elsewhere
// (a static export on the business's own domain); '' = this app.
export default function TalkWidget({ slug, agentName, businessName, nudge, lang = 'en', preview = false, quiet = false, origin = '' }) {
    const t = LABELS[lang] || LABELS.en;
    const name = agentName || t.assistant;
    const [open, setOpen] = useState(false);
    const [showNudge, setShowNudge] = useState(false);
    const dismissedRef = useRef(false);
    const storageKey = `site-nudge-dismissed:${slug}`;

    useEffect(() => {
        try { dismissedRef.current = sessionStorage.getItem(storageKey) === '1'; } catch { /* storage blocked */ }
        const onOpen = () => { setOpen(true); setShowNudge(false); };
        window.addEventListener(TALK_EVENT, onOpen);
        return () => window.removeEventListener(TALK_EVENT, onOpen);
    }, [storageKey]);

    // The nudge bubble comes back a few times while the visitor browses:
    // shown for 7 s, hidden for 18 s, at most 4 times, never after dismissal.
    useEffect(() => {
        if (open || quiet) return undefined;
        let shown = 0;
        const timers = [];
        const cycle = (delay) => {
            timers.push(setTimeout(() => {
                if (dismissedRef.current || shown >= 4) return;
                shown += 1;
                setShowNudge(true);
                timers.push(setTimeout(() => { setShowNudge(false); cycle(18000); }, 7000));
            }, delay));
        };
        cycle(preview ? 600 : 3500);
        return () => timers.forEach(clearTimeout);
    }, [open, preview, quiet]);

    const dismiss = useCallback(() => {
        dismissedRef.current = true;
        setShowNudge(false);
        try { sessionStorage.setItem(storageKey, '1'); } catch { /* storage blocked */ }
    }, [storageKey]);

    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const position = preview ? 'absolute' : 'fixed';

    return (
        <div className={`${position} bottom-5 right-5 z-50 flex flex-col items-end gap-3`} style={{ fontFamily: 'inherit' }}>
            {open && (
                <div
                    role="dialog"
                    aria-label={t.talkTo(name)}
                    className={`${preview ? 'w-[340px] h-[460px]' : 'fixed inset-0 sm:static sm:w-[380px] sm:h-[620px]'} flex flex-col overflow-hidden sm:rounded-2xl shadow-2xl`}
                    style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
                >
                    <div className="flex items-center justify-between px-4 py-3" style={{ background: 'var(--accent)', color: '#fff' }}>
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-full flex items-center justify-center bg-white/20 shrink-0"><Mic size={16} /></span>
                            <div className="min-w-0">
                                <p className="text-sm !font-semibold leading-tight truncate">{name}</p>
                                <p className="text-[11px] opacity-80 truncate">{businessName}</p>
                            </div>
                        </div>
                        <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="p-1.5 rounded-full hover:bg-white/15">
                            <X size={18} />
                        </button>
                    </div>
                    {preview ? (
                        <div className="flex-1 flex items-center justify-center p-6 text-center text-sm" style={{ color: 'var(--muted)' }}>
                            {t.voiceNote}
                        </div>
                    ) : (
                        <iframe
                            src={`${origin}/embed/${encodeURIComponent(slug)}?lang=${lang === 'es' ? 'es' : 'en'}`}
                            title={t.talkTo(name)}
                            allow="microphone; autoplay"
                            className="flex-1 w-full border-0 bg-black"
                        />
                    )}
                </div>
            )}

            {!open && showNudge && (
                <div className="relative max-w-[260px] rounded-2xl px-4 py-3 shadow-xl text-sm" style={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)' }}>
                    <button type="button" onClick={dismiss} aria-label={t.dismiss} className="absolute -top-2 -left-2 w-6 h-6 rounded-full text-xs shadow" style={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--muted)' }}>×</button>
                    <button type="button" onClick={() => { setOpen(true); setShowNudge(false); }} className="text-left">
                        {nudge || t.nudgeDefault(name)}
                    </button>
                </div>
            )}

            {!open && (
                <button
                    type="button"
                    onClick={() => { setOpen(true); setShowNudge(false); }}
                    aria-label={t.talkTo(name)}
                    className="flex items-center gap-2 rounded-full pl-3 pr-4 py-3 shadow-xl text-white text-sm !font-semibold"
                    style={{ background: 'var(--accent)' }}
                >
                    <span className="relative flex w-7 h-7 items-center justify-center rounded-full bg-white/20">
                        <span className="absolute inset-0 rounded-full bg-white/30 animate-ping" />
                        <Mic size={15} />
                    </span>
                    {t.talkTo(name)}
                </button>
            )}
        </div>
    );
}

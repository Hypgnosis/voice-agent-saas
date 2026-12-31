'use client';
// The landing page's live demo: one conversation with Reysponde's own agent,
// started from the hero orb, a question chip, an industry tab or the close.
// The hero shows it inline; anywhere else it opens in a floating dock.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, SendHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { useVoiceSession } from '@/lib/voice/useVoiceSession';

const DEMO_SLUG = 'sovereign-agent'; // Reysponde's own demo agent (Firestore slug)
const DemoCtx = createContext(null);
export const useDemo = () => useContext(DemoCtx);

export function DemoProvider({ t, children }) {
    const session = useVoiceSession({ slug: DEMO_SLUG, kickoff: t.demo.kickoff, channel: 'iframe', lang: t.lang });
    const [origin, setOrigin] = useState(null); // 'hero' | 'dock' | null
    const [persona, setPersona] = useState(null);
    const [heroVisible, setHeroVisible] = useState(true);
    const instructionsRef = useRef('');

    const talk = useCallback(({ voice = true, text = '', from = 'hero', instructions = '', who = null } = {}) => {
        const sameAgent = instructions === instructionsRef.current;
        setOrigin(from === 'hero' ? 'hero' : 'dock');
        setPersona(who);
        if (session.active && sameAgent) {
            if (text) session.sendText(text);
            else if (voice) session.enableVoice();
            return;
        }
        if (session.active) session.stop();
        instructionsRef.current = instructions;
        if (text) session.start({ voice: false, text, instructions });
        else session.start({ voice, instructions });
    }, [session]);

    // Continue with the same agent after a conversation ended.
    const resume = useCallback(({ voice = false, text = '' } = {}) => {
        const instructions = instructionsRef.current;
        if (text) session.start({ voice: false, text, instructions });
        else session.start({ voice, instructions });
    }, [session]);

    const close = useCallback(() => {
        session.reset();
        setOrigin(null);
        setPersona(null);
    }, [session]);

    const open = origin !== null;
    const dock = open && (origin === 'dock' || !heroVisible);
    const value = { session, talk, resume, close, origin, persona, open, dock, setHeroVisible, t };
    return <DemoCtx.Provider value={value}>{children}</DemoCtx.Provider>;
}

export function statusLine(session, d) {
    if (session.active) {
        if (session.status === 'mic-denied') return { text: d.micDenied, tone: 'bg-warn' };
        if (session.speaking) return { text: d.speaking, tone: 'bg-ok' };
        return { text: session.mode === 'voice' ? d.listening : d.typing, tone: 'bg-ok' };
    }
    if (session.connecting) return { text: d.connecting, tone: 'bg-warn' };
    const map = { failed: d.failed, unavailable: d.unavailable, 'rate-limited': d.rateLimited };
    if (map[session.status]) return { text: map[session.status], tone: 'bg-bad' };
    return { text: d.ready, tone: 'bg-ink-mute' };
}

// Transcript + composer, shared by the hero panel and the dock.
export function Conversation({ compact = false, autoFocus = false, showOrb = false }) {
    const { session, resume, close, persona, t } = useDemo();
    const d = t.demo;
    const [draft, setDraft] = useState('');
    const listRef = useRef(null);
    const inputRef = useRef(null);
    const st = statusLine(session, d);

    useEffect(() => {
        const el = listRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }, [session.messages]);
    useEffect(() => { if (autoFocus || session.status === 'mic-denied') inputRef.current?.focus({ preventScroll: true }); }, [autoFocus, session.status]);

    const submit = (e) => {
        e.preventDefault();
        if (!draft.trim()) return;
        if (session.active) session.sendText(draft);
        else resume({ text: draft });
        setDraft('');
    };

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                    {showOrb && <span className="w-10 shrink-0"><Orb levelRef={session.levelRef} follow={false} /></span>}
                    <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{persona || d.title}</p>
                    <p className="flex items-center gap-1.5 text-[11px] text-ink-mute" aria-live="polite">
                        <span className={`dot ${st.tone}`} /> <span className="truncate">{st.text}</span>
                    </p>
                    </div>
                </div>
                <div className="flex shrink-0 items-center">
                    <button type="button" onClick={session.toggleSound} className="btn btn-ghost btn-icon btn-sm" aria-label={session.muted ? d.unmute : d.mute}>
                        {session.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                    </button>
                    <button type="button" onClick={close} className="btn btn-ghost btn-icon btn-sm" aria-label={d.close}><X size={16} /></button>
                </div>
            </div>
            <div ref={listRef} className={`min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-4 ${compact ? 'max-h-[42svh]' : ''}`}>
                {session.messages.length === 0 && !session.connecting && <p className="pt-6 text-center text-sm text-ink-mute">{d.empty}</p>}
                {session.connecting && session.messages.length === 0 && (
                    <div className="flex justify-start"><span className="rounded-2xl rounded-tl-md border border-violet/20 bg-violet/[0.08] px-3.5 py-3"><span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet" style={{ animationDelay: `${i * 160}ms` }} />)}</span></span></div>
                )}
                {session.messages.map((m) => (
                    <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <p className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[0.9rem] leading-relaxed ${m.role === 'user' ? 'rounded-tr-md bg-white/[0.07] text-ink' : 'rounded-tl-md border border-violet/20 bg-violet/[0.08] text-ink'}`}>
                            {m.text}
                        </p>
                    </div>
                ))}
            </div>
            <div className="border-t border-line p-2.5">
                <div className="flex items-center gap-2">
                    <form onSubmit={submit} className="relative flex-1">
                        <input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={d.placeholder} aria-label={d.placeholder} className="field h-10 rounded-full pl-4 pr-10 text-[0.875rem]" />
                        <button type="submit" disabled={!draft.trim()} className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink-soft hover:bg-white/[0.06] hover:text-ink disabled:opacity-40" aria-label={d.send}>
                            <SendHorizontal size={15} />
                        </button>
                    </form>
                    {session.active && session.mode === 'text' && (
                        <button type="button" onClick={session.enableVoice} className="btn btn-secondary btn-icon h-10 w-10" aria-label={d.useVoice} title={d.useVoice}>
                            {session.status === 'mic-denied' ? <MicOff size={16} /> : <Mic size={16} />}
                        </button>
                    )}
                    {!session.active && !session.connecting && (
                        <button type="button" onClick={() => resume({ voice: true })} className="grid h-10 w-10 place-items-center rounded-full bg-[linear-gradient(180deg,#8f6dff,#6c4ef2)] text-white" aria-label={d.useVoice} title={d.useVoice}>
                            <Mic size={16} />
                        </button>
                    )}
                    {session.active && (
                        <button type="button" onClick={session.stop} className="grid h-10 w-10 place-items-center rounded-full border border-bad/30 bg-bad/15 text-bad hover:bg-bad/25" aria-label={d.end} title={d.end}>
                            <PhoneOff size={15} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export function DemoDock() {
    const { dock, t } = useDemo();
    if (!dock) return null;
    return (
        <div className="fixed inset-x-3 bottom-3 z-[65] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]" role="dialog" aria-label={t.demo.dock}>
            <div className="panel flex h-[min(520px,70svh)] flex-col overflow-hidden bg-surface animate-rise">
                <Conversation showOrb />
            </div>
        </div>
    );
}

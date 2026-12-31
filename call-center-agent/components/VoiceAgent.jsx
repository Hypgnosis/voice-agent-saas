'use client';
// The agent's own page (/agent/[slug]) and embed (/embed/[slug]), also used
// inside every talking website. Voice is optional: questions can be typed,
// and if the microphone is refused the conversation carries on in text.
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, SendHorizontal, Volume2, VolumeX } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { useVoiceSession } from '@/lib/voice/useVoiceSession';

const COPY = {
    en: {
        ready: 'Ready to talk', connecting: 'Connecting…', speaking: 'Speaking', listening: 'Listening', reading: 'Typing mode',
        micDenied: 'Microphone is off. You can type instead.', unavailable: 'This assistant is not available right now.',
        rateLimited: 'Too many attempts. Try again in a minute.', failed: "Couldn't connect. Tap to try again.",
        hello: 'How can I help?', hint: 'Tap the microphone, type, or pick a question.',
        examples: ['What are your hours?', "I'd like to book an appointment.", 'What services do you offer?'],
        placeholder: 'Type a message', talk: 'Tap to talk', end: 'End', useVoice: 'Use voice', send: 'Send',
        handoff: 'Our team will follow up on this conversation.', call: 'Call', mute: 'Mute', unmute: 'Turn sound on',
        kickoff: 'Hello! (Greet me in English and say briefly how you can help.)',
    },
    es: {
        ready: 'Listo para hablar', connecting: 'Conectando…', speaking: 'Hablando', listening: 'Escuchando', reading: 'Modo texto',
        micDenied: 'El micrófono está apagado. Puede escribir.', unavailable: 'Este asistente no está disponible por ahora.',
        rateLimited: 'Demasiados intentos. Intente en un minuto.', failed: 'No se pudo conectar. Toque para reintentar.',
        hello: '¿En qué le ayudo?', hint: 'Toque el micrófono, escriba o elija una pregunta.',
        examples: ['¿Cuál es su horario?', 'Me gustaría agendar una cita.', '¿Qué servicios ofrecen?'],
        placeholder: 'Escriba un mensaje', talk: 'Toque para hablar', end: 'Terminar', useVoice: 'Usar voz', send: 'Enviar',
        handoff: 'Nuestro equipo le dará seguimiento.', call: 'Llamar', mute: 'Silenciar', unmute: 'Activar sonido',
        kickoff: '¡Hola! (Salúdame en español y dime brevemente en qué me puedes ayudar.)',
    },
};

// `pageLang` ('es' | 'en'): the language of the site the visitor opened the
// assistant from. It wins over the business's default language.
export default function VoiceAgent({ slug = 'yo-te-cuido', parentInstructions = '', pageLang = '' }) {
    const [lang, setLang] = useState(pageLang || 'en');
    const v = useVoiceSession({ slug, parentInstructions, prefetch: true, kickoff: COPY[lang].kickoff, lang: pageLang });
    const t = COPY[lang];
    const [draft, setDraft] = useState('');
    const endRef = useRef(null);
    const inputRef = useRef(null);

    // Without a page language, the agent's own language arrives with its config.
    const configLang = (v.config?.primary_lang || '').toLowerCase().startsWith('es') ? 'es' : 'en';
    if (!pageLang && v.config && configLang !== lang) setLang(configLang);

    useEffect(() => {
        if (v.messages.length) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [v.messages]);
    useEffect(() => { if (v.status === 'mic-denied') inputRef.current?.focus(); }, [v.status]);

    const statusText = v.active
        ? v.status === 'mic-denied' ? t.micDenied : v.speaking ? t.speaking : v.mode === 'voice' ? t.listening : t.reading
        : { ready: t.ready, connecting: t.connecting, unavailable: t.unavailable, 'rate-limited': t.rateLimited, failed: t.failed, 'mic-denied': t.micDenied }[v.status] || t.ready;
    const tone = v.active ? (v.status === 'mic-denied' ? 'bg-warn' : 'bg-ok') : ['unavailable', 'rate-limited', 'failed'].includes(v.status) ? 'bg-bad' : v.connecting ? 'bg-warn' : 'bg-ink-mute';
    const talking = v.messages.length > 0;
    const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    const submit = (e) => {
        e.preventDefault();
        if (!draft.trim()) return;
        v.sendText(draft);
        setDraft('');
    };

    return (
        <div className="relative flex h-[100svh] flex-col overflow-hidden bg-canvas text-ink">
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-[18%] h-[70%] w-[140%] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(92,60,230,.16),transparent)]" />

            <header className="relative z-10 flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <div className="min-w-0">
                    <h1 className="truncate text-sm font-medium">{v.config?.business_name || 'Voice assistant'}</h1>
                    <p className="flex items-center gap-1.5 text-[11px] text-ink-mute" aria-live="polite">
                        <span className={`dot ${tone}`} />
                        <span className="truncate">{statusText}</span>
                        {v.active && <span className="font-mono num">· {fmt(v.duration)}</span>}
                    </p>
                </div>
                <button onClick={v.toggleSound} className="btn btn-ghost btn-icon" aria-label={v.muted ? t.unmute : t.mute}>
                    {v.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
            </header>

            <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
                <div className={`mx-auto shrink-0 transition-[width,margin] duration-500 ${talking ? 'mt-3 w-[104px]' : 'mt-[5vh] w-[min(58vw,230px)]'}`}>
                    <Orb levelRef={v.levelRef} follow={false} label="Voice assistant" />
                </div>
                {!talking ? (
                    <div className="mx-auto max-w-sm pb-6 text-center animate-fade">
                        <p className="display text-[1.7rem] leading-tight">{t.hello}</p>
                        <p className="mt-1.5 text-sm text-ink-mute">{t.hint}</p>
                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                            {t.examples.map((q) => (
                                <button key={q} onClick={() => v.sendText(q)} disabled={v.connecting} className="btn btn-secondary btn-sm">{q}</button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 py-4">
                        {v.messages.map((m) => (
                            <div key={m.id} className={`flex max-w-[85%] flex-col animate-rise ${m.role === 'user' ? 'items-end self-end' : 'items-start self-start'}`}>
                                <div className={`rounded-2xl px-3.5 py-2.5 text-[0.9rem] leading-relaxed ${m.role === 'user' ? 'rounded-tr-md bg-white/[0.07]' : 'rounded-tl-md border border-violet/20 bg-violet/[0.08]'}`}>
                                    {m.text}
                                </div>
                            </div>
                        ))}
                        <div ref={endRef} />
                    </div>
                )}
            </main>

            {v.handoff && (
                <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 border-t border-warn/20 bg-warn/[0.07] px-4 py-2.5 text-center text-xs text-warn">
                    <span>{t.handoff}</span>
                    {v.config?.phone_number && <a href={`tel:${v.config.phone_number}`} className="font-semibold underline underline-offset-2">{t.call} {v.config.phone_number}</a>}
                </div>
            )}

            <footer className="relative z-10 border-t border-line p-3">
                <div className="mx-auto flex max-w-2xl items-center gap-2">
                    <form onSubmit={submit} className="relative flex-1">
                        <input
                            ref={inputRef}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            placeholder={t.placeholder}
                            className="field h-11 rounded-full pl-4 pr-11"
                            aria-label={t.placeholder}
                        />
                        <button type="submit" disabled={!draft.trim() || v.connecting} className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink-soft hover:bg-white/[0.06] hover:text-ink disabled:opacity-40" aria-label={t.send}>
                            <SendHorizontal size={16} />
                        </button>
                    </form>
                    {v.active ? (
                        <>
                            {v.mode === 'text' && (
                                <button onClick={v.enableVoice} className="btn btn-secondary btn-icon h-11 w-11" aria-label={t.useVoice} title={t.useVoice}>
                                    {v.status === 'mic-denied' ? <MicOff size={17} /> : <Mic size={17} />}
                                </button>
                            )}
                            <button onClick={v.stop} className="grid h-11 w-11 place-items-center rounded-full border border-bad/30 bg-bad/15 text-bad hover:bg-bad/25" aria-label={t.end} title={t.end}>
                                <PhoneOff size={17} />
                            </button>
                        </>
                    ) : (
                        <button
                            onClick={() => v.start({ voice: true })}
                            disabled={v.connecting}
                            aria-label={t.talk}
                            title={t.talk}
                            className="grid h-11 w-11 place-items-center rounded-full bg-[linear-gradient(180deg,#8f6dff,#6c4ef2)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.25),0_10px_24px_-12px_rgba(76,44,190,.9)] hover:brightness-110 active:scale-95 disabled:opacity-60"
                        >
                            {v.connecting ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Mic size={19} />}
                        </button>
                    )}
                </div>
            </footer>
        </div>
    );
}

'use client';
// After the questionnaire: the receptionist "comes alive". The agent can be
// tried at once (it exists as soon as the answers are saved) while the
// website draft is written and its photos are queued.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, Globe, Loader2, Mic, Plus, X } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { Wordmark } from '@/components/brand/Brand';
import { COPY } from '@/components/onboarding/copy';

function StepRow({ state, children }) {
    return (
        <li className="flex items-start gap-3 py-3 text-sm">
            <span className="mt-0.5 shrink-0">
                {state === 'done' && <CheckCircle2 size={16} className="text-ok" />}
                {state === 'working' && <Loader2 size={16} className="animate-spin text-ink-soft" />}
                {state === 'warn' && <AlertTriangle size={16} className="text-warn" />}
                {state === 'info' && <span className="block h-4 w-4 rounded-full border border-line-strong" />}
            </span>
            <span className={state === 'working' ? 'text-ink' : 'text-ink-soft'}>{children}</span>
        </li>
    );
}

export default function Finish({ lang = 'en', mode = 'invite', result, build, contact = '', onOpenAgent, builderHref, onAnother }) {
    const t = COPY[lang === 'es' ? 'es' : 'en'];
    const f = t.finish;
    const admin = mode === 'admin';
    const building = !build;
    const [talking, setTalking] = useState(false);
    const levelRef = useRef(0);
    const talkRef = useRef(null);

    // A soft "thinking" pulse in the orb while the site is being written.
    useEffect(() => {
        if (!building) { levelRef.current = 0; return undefined; }
        let raf;
        const tick = (ms) => { levelRef.current = 0.16 + 0.12 * Math.sin(ms / 420); raf = requestAnimationFrame(tick); };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [building]);

    useEffect(() => { if (talking) talkRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [talking]);

    const agent = build?.agent_name || result?.agent_name || '';
    const photos = build?.photos_queued || 0;
    const siteState = building ? 'working' : build.error ? 'warn' : 'done';

    return (
        <div className={admin ? 'relative' : 'relative min-h-[100svh] overflow-hidden bg-canvas text-ink'}>
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[70vh] w-[140%] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(92,60,230,.16),transparent)]" />
            {!admin && (
                <header className="relative z-10 mx-auto flex max-w-5xl items-center px-5 py-5 sm:px-8">
                    <Wordmark size={24} />
                </header>
            )}
            <main className={`relative z-10 mx-auto max-w-2xl text-center ${admin ? 'py-6' : 'px-5 pb-20 pt-4'}`}>
                <div className="mx-auto w-[min(58vw,240px)] animate-fade">
                    <Orb levelRef={levelRef} follow={false} label={agent || 'Receptionist'} />
                </div>
                <p className="eyebrow mt-6">{result?.name}</p>
                <h1 className="display mt-3 text-[2.5rem] leading-[1.04] sm:text-[3.25rem]" aria-live="polite">{f.meet(agent)}</h1>
                <p className="mx-auto mt-4 max-w-lg text-[0.9375rem] leading-relaxed text-ink-soft">{f.ready}</p>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                    <button type="button" onClick={() => setTalking((v) => !v)} className="btn btn-live btn-lg">
                        {talking ? <X size={16} /> : <Mic size={16} />} {talking ? f.hideTalk : f.talk(agent)}
                    </button>
                    {building ? (
                        <span className="btn btn-secondary btn-lg pointer-events-none opacity-60"><Loader2 size={16} className="animate-spin" /> {f.steps.site}</span>
                    ) : build.preview_path ? (
                        <a href={build.preview_path} target="_blank" rel="noopener" className="btn btn-secondary btn-lg"><Globe size={16} /> {f.preview} <ExternalLink size={14} className="text-ink-mute" /></a>
                    ) : null}
                </div>
                {!building && build.preview_path && !admin && <p className="mt-2.5 text-xs text-ink-mute">{f.previewHint}</p>}

                {talking && result?.slug && (
                    <div ref={talkRef} className="panel mx-auto mt-8 max-w-md overflow-hidden p-0 text-left animate-rise">
                        <iframe src={`/embed/${result.slug}`} title={f.talk(agent)} allow="microphone; autoplay" className="block h-[560px] w-full border-0" />
                    </div>
                )}

                <ul className="panel mx-auto mt-10 max-w-lg divide-y divide-line px-5 text-left">
                    <StepRow state="done">{f.steps.saved}</StepRow>
                    <StepRow state="done">{f.steps.taught(result?.name || '')}</StepRow>
                    <StepRow state={siteState}>{building ? `${f.steps.site}…` : build.error ? `${f.steps.siteFailed}. ${admin ? build.error : ''}` : f.steps.siteDone}</StepRow>
                    {!building && !build.error && (
                        <StepRow state={photos ? 'working' : 'info'}>{photos ? f.steps.photos(photos) : f.steps.photosManual}</StepRow>
                    )}
                </ul>

                {admin ? (
                    <div className="mt-8 flex flex-wrap justify-center gap-2.5">
                        {onOpenAgent && <button type="button" onClick={onOpenAgent} className="btn btn-primary">{f.openAgent} <ArrowRight size={15} /></button>}
                        {builderHref && <Link href={builderHref} className="btn btn-secondary"><Globe size={15} /> {f.openBuilder}</Link>}
                        {onAnother && <button type="button" onClick={onAnother} className="btn btn-ghost"><Plus size={15} /> {f.another}</button>}
                    </div>
                ) : (
                    <section className="mx-auto mt-12 max-w-lg text-left">
                        <h2 className="eyebrow">{f.nextTitle}</h2>
                        <ol className="mt-4 space-y-3">
                            {f.next.map((line, i) => (
                                <li key={line} className="flex gap-3.5 text-sm leading-relaxed text-ink-soft">
                                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line-strong font-mono text-[11px] text-ink-mute num">{i + 1}</span>
                                    <span className="pt-0.5">{line}</span>
                                </li>
                            ))}
                        </ol>
                        {contact && <p className="mt-6 text-sm text-ink-mute">{f.contactLine(contact)}</p>}
                    </section>
                )}
            </main>
        </div>
    );
}

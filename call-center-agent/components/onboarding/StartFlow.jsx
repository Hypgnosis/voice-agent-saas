'use client';
// /start/:token — the public questionnaire link, start to finish:
// check the link -> questionnaire -> create the agent -> write the site.
// A finished submission is remembered on the device, so reopening the link
// shows the result again instead of an "already used" message.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2, ShieldAlert } from 'lucide-react';
import { CrownMark } from '@/components/brand/Brand';
import Questionnaire, { clearSaved } from '@/components/onboarding/Questionnaire';
import Finish from '@/components/onboarding/Finish';
import { COPY } from '@/components/onboarding/copy';

function read(key) {
    try { return JSON.parse(window.localStorage.getItem(key) || 'null'); } catch { return null; }
}
function write(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}
function newId() {
    try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`; }
}

function Gate({ lang, state }) {
    const t = COPY[lang].gate;
    if (state === 'loading') {
        return (
            <main className="grid min-h-[100svh] place-items-center bg-canvas text-ink-mute">
                <div className="flex flex-col items-center gap-4 animate-fade"><CrownMark size={44} /><Loader2 size={18} className="animate-spin" /></div>
            </main>
        );
    }
    const [title, body] = t[state] || t.error;
    return (
        <main className="grid min-h-[100svh] place-items-center bg-canvas px-6 text-ink">
            <div className="flex max-w-sm flex-col items-center text-center animate-rise">
                <span className="grid h-14 w-14 place-items-center rounded-2xl border border-line bg-white/[0.03] text-ink-soft"><ShieldAlert size={24} /></span>
                <h1 className="display mt-6 text-3xl">{title}</h1>
                <p className="mt-2 text-sm leading-relaxed text-ink-mute">{body}</p>
                <Link href={lang === 'es' ? '/es' : '/'} className="btn btn-secondary mt-7">{t.home}</Link>
            </div>
        </main>
    );
}

export default function StartFlow({ token }) {
    const keys = useMemo(() => ({ draft: `reysponde:start:${token}`, done: `reysponde:start:${token}:done`, sid: `reysponde:start:${token}:sid` }), [token]);
    const [gate, setGate] = useState({ state: 'loading', lang: 'en', prefill: '' });
    const [lang, setLang] = useState('en');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);
    const [build, setBuild] = useState(null);
    const [contact, setContact] = useState('');

    const runBuild = useCallback(async (r) => {
        setBuild(null);
        try {
            const res = await fetch(`/api/start/${token}/build`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ business_id: r.business_id, key: r.key }),
            });
            const data = await res.json().catch(() => ({}));
            setBuild(res.ok ? data : { error: data.error || 'error' });
        } catch {
            setBuild({ error: 'network' });
        }
    }, [token]);

    useEffect(() => {
        let alive = true;
        const done = read(keys.done);
        fetch(`/api/start/${token}`)
            .then((r) => r.json())
            .then((d) => {
                if (!alive) return;
                const l = done?.result?.lang || d.lang || 'en';
                setLang(l);
                if (done?.result) {
                    setResult(done.result);
                    setContact(done.contact || '');
                    runBuild(done.result);
                }
                setGate({ state: d.state || 'error', lang: d.lang || 'en', prefill: d.prefill?.business_name || '' });
            })
            .catch(() => alive && setGate({ state: 'error', lang: 'en', prefill: '' }));
        return () => { alive = false; };
    }, [token, keys, runBuild]);

    const submit = async (answers) => {
        setSubmitting(true);
        setError('');
        const sid = read(keys.sid) || newId();
        write(keys.sid, sid);
        try {
            const res = await fetch(`/api/start/${token}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answers, submission_id: sid }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || COPY[answers.lang].gate.error[1]);
                setSubmitting(false);
                return;
            }
            const who = answers.owner.email || answers.owner.phone || '';
            write(keys.done, { result: data, contact: who });
            clearSaved(keys.draft);
            clearSaved(keys.sid);
            setContact(who);
            setResult(data);
            setLang(data.lang || answers.lang);
            window.scrollTo({ top: 0 });
            runBuild(data);
        } catch {
            setError(COPY[answers.lang].gate.error[1]);
        }
        setSubmitting(false);
    };

    if (result) return <Finish lang={lang} result={result} build={build} contact={contact} />;
    if (gate.state !== 'open') return <Gate lang={lang} state={gate.state} />;
    return (
        <Questionnaire
            initialLang={gate.lang}
            prefillName={gate.prefill}
            storageKey={keys.draft}
            onSubmit={submit}
            submitting={submitting}
            submitError={error}
            onLangChange={setLang}
        />
    );
}

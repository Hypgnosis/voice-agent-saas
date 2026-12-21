'use client';
// Command center → Questionnaires: make a link for a new business, send it
// (copy or WhatsApp), and see what each link created.
import { useCallback, useEffect, useState } from 'react';
import { Ban, Copy, ExternalLink, Link2, Loader2, MessageCircle, Plus, RefreshCw } from 'lucide-react';
import { EmptyState, Field, Section, timeAgo } from '@/components/app/ui';

const STATE = {
    open: ['Waiting for answers', 'text-ink-soft'],
    used: ['Filled in', 'border-ok/25 text-ok'],
    expired: ['Expired', 'text-ink-mute'],
    revoked: ['Turned off', 'text-ink-mute'],
};

export function linkFor(token) {
    return `${window.location.origin}/start/${token}`;
}

export function whatsappShare(token, lang) {
    const url = linkFor(token);
    const text = lang === 'es'
        ? `¡Hola! Este es el enlace para crear su recepcionista con IA. Toma unos 10 minutos y al final podrá hablar con ella: ${url}`
        : `Hi! Here's the link to set up your AI receptionist. It takes about 10 minutes, and at the end you can talk to it: ${url}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

export default function QuestionnaireLinks({ getToken, onToast, onOpenBusiness }) {
    const [invites, setInvites] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');
    const [form, setForm] = useState({ business_name: '', label: '', lang: 'es', max_uses: '1' });
    const [fresh, setFresh] = useState(null);

    const api = useCallback(async (path, opts = {}) => {
        const token = await getToken();
        const res = await fetch(path, { ...opts, headers: { Authorization: `Bearer ${token}`, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
    }, [getToken]);

    const [reload, setReload] = useState(0);
    useEffect(() => {
        let alive = true;
        api('/api/onboarding/invites')
            .then((d) => { if (alive) { setError(''); setInvites(d.invites); } })
            .catch((e) => { if (alive) { setError(e.message); setInvites([]); } });
        return () => { alive = false; };
    }, [api, reload]);
    const load = () => { setInvites(null); setReload((n) => n + 1); };

    const create = async (e) => {
        e.preventDefault();
        setBusy('create');
        try {
            const { invite } = await api('/api/onboarding/invites', { method: 'POST', body: JSON.stringify(form) });
            setFresh(invite);
            setInvites((list) => [invite, ...(list || [])]);
            setForm((f) => ({ ...f, business_name: '', label: '' }));
            const ok = await copyText(linkFor(invite.token));
            onToast?.(ok ? 'Link created and copied' : 'Link created');
        } catch (err) {
            onToast?.(err.message, 'error');
        }
        setBusy('');
    };

    const revoke = async (token) => {
        if (!window.confirm('Turn this link off? Businesses it already created are kept.')) return;
        setBusy(token);
        try {
            const { invite } = await api(`/api/onboarding/invites/${token}`, { method: 'DELETE' });
            setInvites((list) => list.map((i) => (i.token === token ? invite : i)));
            if (fresh?.token === token) setFresh(null);
            onToast?.('Link turned off');
        } catch (err) {
            onToast?.(err.message, 'error');
        }
        setBusy('');
    };

    const copy = async (token) => onToast?.((await copyText(linkFor(token))) ? 'Link copied' : 'Copy failed. Select the link and copy it.', 'success');

    return (
        <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8 sm:py-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-sm text-ink-mute">New businesses</p>
                    <h1 className="display mt-1 text-[2.4rem] leading-tight">Questionnaires</h1>
                    <p className="mt-2 max-w-xl text-ink-soft">Send a business a link. They answer from their phone in about 10 minutes, then talk to their new receptionist, and their website draft is built for you to review.</p>
                </div>
                <button type="button" onClick={load} className="btn btn-secondary btn-sm"><RefreshCw size={14} /> Refresh</button>
            </div>

            <Section className="mt-8" title="New link" icon={Link2} description="Single-use links are for one business. A reusable link can go in your bio, a post or an ad.">
                <form onSubmit={create} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Business name" hint="Optional. Fills in the first question for them.">
                            <input className="field" value={form.business_name} onChange={(e) => setForm((f) => ({ ...f, business_name: e.target.value }))} placeholder="Sonrisa Dental" maxLength={80} />
                        </Field>
                        <Field label="Note for you" hint="Optional. Only you see it.">
                            <input className="field" value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} placeholder="Met at the expo, Dr. Pérez" maxLength={80} />
                        </Field>
                        <Field label="Questionnaire language" hint="They can switch it themselves.">
                            <select className="field" value={form.lang} onChange={(e) => setForm((f) => ({ ...f, lang: e.target.value }))}>
                                <option value="es">Spanish</option>
                                <option value="en">English</option>
                            </select>
                        </Field>
                        <Field label="Who is it for?">
                            <select className="field" value={form.max_uses} onChange={(e) => setForm((f) => ({ ...f, max_uses: e.target.value }))}>
                                <option value="1">One business (single use)</option>
                                <option value="10">Up to 10 businesses (reusable)</option>
                                <option value="25">Up to 25 businesses (reusable)</option>
                            </select>
                        </Field>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-ink-mute">Links expire after 30 days.</p>
                        <button type="submit" disabled={busy === 'create'} className="btn btn-primary">
                            {busy === 'create' ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Create link
                        </button>
                    </div>
                </form>

                {fresh && (
                    <div className="mt-5 rounded-xl border border-ok/25 bg-ok/[0.05] p-4 animate-rise">
                        <p className="text-sm font-medium text-ok">Ready to send{fresh.prefill_name ? ` to ${fresh.prefill_name}` : ''}</p>
                        <p className="mt-2 select-all break-all font-mono text-xs text-ink-soft">{linkFor(fresh.token)}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" onClick={() => copy(fresh.token)} className="btn btn-secondary btn-sm"><Copy size={14} /> Copy link</button>
                            <a href={whatsappShare(fresh.token, fresh.lang)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><MessageCircle size={14} /> Send by WhatsApp</a>
                            <a href={linkFor(fresh.token)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={14} /> Open</a>
                        </div>
                    </div>
                )}
            </Section>

            <div className="mt-8 space-y-3">
                {invites === null ? (
                    [0, 1, 2].map((i) => <div key={i} className="skeleton h-24" />)
                ) : error ? (
                    <p className="rounded-xl border border-bad/25 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>
                ) : invites.length === 0 ? (
                    <div className="panel"><EmptyState icon={Link2} title="No links yet" body="Create a link above and send it to a business. What they fill in shows up here." /></div>
                ) : invites.map((inv) => {
                    const [stateLabel, stateTone] = inv.max_uses > 1 && inv.state === 'open'
                        ? [`${inv.uses} of ${inv.max_uses} used`, 'text-ink-soft']
                        : STATE[inv.state] || STATE.open;
                    return (
                        <article key={inv.token} className="panel p-5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="truncate font-medium text-ink">{inv.prefill_name || inv.label || (inv.max_uses > 1 ? 'Reusable link' : 'Questionnaire link')}</p>
                                    <p className="mt-0.5 text-xs text-ink-mute">
                                        {inv.prefill_name && inv.label ? `${inv.label} · ` : ''}{inv.lang === 'es' ? 'Spanish' : 'English'} · created {timeAgo(inv.created_at)}
                                    </p>
                                </div>
                                <span className={`chip ${stateTone}`}>{stateLabel}</span>
                            </div>

                            {inv.submissions.length > 0 && (
                                <ul className="mt-4 divide-y divide-line border-t border-line">
                                    {inv.submissions.map((s) => (
                                        <li key={s.business_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                            <div className="min-w-0">
                                                <button type="button" onClick={() => onOpenBusiness?.(s.business_id)} className="truncate text-sm font-medium text-ink underline-offset-2 hover:underline">{s.name}</button>
                                                <p className="mt-0.5 truncate text-xs text-ink-mute">{[s.owner_name, s.owner_email, s.owner_phone].filter(Boolean).join(' · ')} · {timeAgo(s.at)}</p>
                                            </div>
                                            <a href={`/preview/${s.business_id}?k=${encodeURIComponent(s.key)}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> Site preview</a>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {inv.state === 'open' && (
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <button type="button" onClick={() => copy(inv.token)} className="btn btn-secondary btn-sm"><Copy size={14} /> Copy link</button>
                                    <a href={whatsappShare(inv.token, inv.lang)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><MessageCircle size={14} /> WhatsApp</a>
                                    <button type="button" onClick={() => revoke(inv.token)} disabled={busy === inv.token} className="btn btn-ghost btn-sm ml-auto">
                                        {busy === inv.token ? <Loader2 size={14} className="animate-spin" /> : <Ban size={14} />} Turn off
                                    </button>
                                </div>
                            )}
                        </article>
                    );
                })}
            </div>
        </div>
    );
}

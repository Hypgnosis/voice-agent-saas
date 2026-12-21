'use client';
// Agent → Owner tab (admins): the contact from the questionnaire, the private
// site preview link, and who can sign in to this business's dashboard.
import { useCallback, useEffect, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Copy, ExternalLink, Globe, KeyRound, Loader2, Mail, MessageCircle, Phone, UserMinus, UserPlus, UserRound } from 'lucide-react';
import { auth } from '@/lib/firebase/client';
import { Field, Section } from '@/components/app/ui';

function inviteMessage({ lang, name, email, link }) {
    const portal = `${window.location.origin}/portal`;
    return lang === 'es'
        ? `¡Hola${name ? ` ${name}` : ''}! Su panel de Reysponde está listo.\n\n1) Elija su contraseña aquí (el enlace funciona por 1 hora):\n${link}\n\n2) Después inicie sesión en ${portal} con ${email}.\n\nSi el enlace ya venció, abra ${portal}, escriba su correo y presione "Forgot password?".`
        : `Hi${name ? ` ${name}` : ''}! Your Reysponde dashboard is ready.\n\n1) Choose your password here (the link works for 1 hour):\n${link}\n\n2) Then sign in at ${portal} with ${email}.\n\nIf the link has expired, open ${portal}, type your email and press "Forgot password?".`;
}

const digits = (p) => String(p || '').replace(/[^\d]/g, '');

export default function OwnerAccessPanel({ business, getToken, onToast }) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [form, setForm] = useState({ email: '', name: '' });
    const [busy, setBusy] = useState('');
    const [granted, setGranted] = useState(null);

    const api = useCallback(async (method, body) => {
        const token = await getToken();
        const res = await fetch(`/api/businesses/${business.id}/owner`, {
            method,
            headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
            body: body ? JSON.stringify(body) : undefined,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
        return json;
    }, [business.id, getToken]);

    useEffect(() => {
        let alive = true;
        api('GET')
            .then((d) => {
                if (!alive) return;
                setData(d);
                setForm({ email: d.contact?.email || '', name: d.contact?.name || '' });
            })
            .catch((e) => alive && setError(e.message));
        return () => { alive = false; };
    }, [api]);

    const grant = async (e) => {
        e.preventDefault();
        setBusy('grant');
        try {
            const r = await api('POST', form);
            setData((d) => ({ ...d, people: r.people }));
            setGranted({ ...r, email: form.email.trim().toLowerCase(), name: form.name.trim() });
            onToast?.(r.created ? 'Login created and access given' : 'Access given');
        } catch (err) {
            onToast?.(err.message, 'error');
        }
        setBusy('');
    };

    const remove = async (uid, email) => {
        if (!window.confirm(`Remove ${email || 'this person'}'s access to ${business.name}? Their login stays; they just won't see this business.`)) return;
        setBusy(uid);
        try {
            const r = await api('DELETE', { uid });
            setData((d) => ({ ...d, people: r.people }));
            onToast?.('Access removed');
        } catch (err) {
            onToast?.(err.message, 'error');
        }
        setBusy('');
    };

    const emailLink = async () => {
        setBusy('email');
        try {
            // Firebase sends its standard "reset your password" email, which
            // is how a new login chooses its first password.
            await sendPasswordResetEmail(auth, granted.email);
            onToast?.(`Email sent to ${granted.email}`);
        } catch (err) {
            onToast?.(err.code === 'auth/too-many-requests' ? 'Too many emails. Try again later, or send the message instead.' : 'Could not send the email.', 'error');
        }
        setBusy('');
    };

    const copy = async (text, ok) => {
        try { await navigator.clipboard.writeText(text); onToast?.(ok); } catch { onToast?.('Copy failed', 'error'); }
    };

    if (error) return <p className="rounded-xl border border-bad/25 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>;
    if (!data) return <div className="space-y-4"><div className="skeleton h-32" /><div className="skeleton h-40" /></div>;

    const c = data.contact;
    const message = granted ? inviteMessage({ lang: data.lang, name: granted.name, email: granted.email, link: granted.reset_link }) : '';
    const waTo = digits(c?.phone);

    return (
        <div className="space-y-4">
            {c && (c.name || c.email || c.phone) && (
                <Section title="From the questionnaire" icon={UserRound} description={data.source === 'questionnaire' ? 'The person who filled in the link.' : 'Entered during guided setup.'}>
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                        <p><span className="block text-xs text-ink-mute">Name</span>{c.name || '—'}{c.role ? <span className="text-ink-mute"> · {c.role}</span> : null}</p>
                        <p><span className="block text-xs text-ink-mute">Wants</span>Website{data.wants?.whatsapp ? ', WhatsApp' : ''}{data.wants?.phone ? ', phone calls (coming soon)' : ''}</p>
                        {c.email && <p><span className="block text-xs text-ink-mute">Email</span><a className="underline-offset-2 hover:underline" href={`mailto:${c.email}`}>{c.email}</a></p>}
                        {c.phone && <p><span className="block text-xs text-ink-mute">Phone</span><a className="underline-offset-2 hover:underline" href={`tel:${c.phone}`}>{c.phone}</a></p>}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                        {c.email && <a href={`mailto:${c.email}`} className="btn btn-secondary btn-sm"><Mail size={14} /> Email</a>}
                        {waTo && <a href={`https://wa.me/${waTo}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><MessageCircle size={14} /> WhatsApp</a>}
                        {c.phone && <a href={`tel:${c.phone}`} className="btn btn-ghost btn-sm"><Phone size={14} /> Call</a>}
                    </div>
                </Section>
            )}

            <Section title="Website preview link" icon={Globe} description={data.published ? 'The site is published. This private link shows the same site.' : 'A private link to the draft. Send it to the owner before you publish; only people with the link can open it.'}>
                <p className="select-all break-all rounded-lg border border-line bg-black/20 px-3 py-2 font-mono text-xs text-ink-soft">{`${typeof window !== 'undefined' ? window.location.origin : ''}${data.preview_path}`}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => copy(`${window.location.origin}${data.preview_path}`, 'Preview link copied')} className="btn btn-secondary btn-sm"><Copy size={14} /> Copy</button>
                    <a href={data.preview_path} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={14} /> Open</a>
                </div>
                {!data.site_ready && <p className="field-hint">The site hasn&apos;t been written yet. Open the website builder and press Generate.</p>}
            </Section>

            <Section title="Dashboard access" icon={KeyRound} description="People who can sign in and see this business: conversations, the website builder and its settings.">
                {data.people.length > 0 ? (
                    <ul className="mb-5 divide-y divide-line rounded-xl border border-line">
                        {data.people.map((p) => (
                            <li key={p.uid} className="flex items-center justify-between gap-3 px-4 py-3">
                                <span className="min-w-0">
                                    <span className="block truncate text-sm text-ink">{p.email || p.uid}</span>
                                    <span className="block text-xs text-ink-mute">{p.name ? `${p.name} · ` : ''}{p.role === 'admin' ? 'Admin' : 'Owner'}</span>
                                </span>
                                <button type="button" onClick={() => remove(p.uid, p.email)} disabled={busy === p.uid} className="btn btn-ghost btn-sm">
                                    {busy === p.uid ? <Loader2 size={14} className="animate-spin" /> : <UserMinus size={14} />} Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mb-5 text-sm text-ink-mute">Nobody besides admins can sign in to this business yet.</p>
                )}

                <form onSubmit={grant} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Their email"><input type="email" required className="field" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="owner@business.com" /></Field>
                        <Field label="Their name"><input className="field" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Optional" /></Field>
                    </div>
                    <button type="submit" disabled={busy === 'grant' || !form.email.trim()} className="btn btn-primary btn-sm">
                        {busy === 'grant' ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />} Give dashboard access
                    </button>
                </form>

                {granted && (
                    <div className="mt-5 rounded-xl border border-ok/25 bg-ok/[0.05] p-4 animate-rise">
                        <p className="text-sm font-medium text-ok">{granted.created ? `Login created for ${granted.email}` : `${granted.email} can now see ${business.name}`}</p>
                        {granted.is_admin && <p className="mt-1 text-xs text-ink-mute">This person is an admin, so they already see every business.</p>}
                        <p className="mt-2 text-xs leading-relaxed text-ink-soft">Send them this message so they can choose a password. The link inside works for one hour.</p>
                        <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-black/20 p-3 font-sans text-xs leading-relaxed text-ink-soft">{message}</pre>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" onClick={() => copy(message, 'Message copied')} className="btn btn-secondary btn-sm"><Copy size={14} /> Copy message</button>
                            <a href={`https://wa.me/${waTo}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><MessageCircle size={14} /> Send by WhatsApp</a>
                            <button type="button" onClick={emailLink} disabled={busy === 'email'} className="btn btn-ghost btn-sm">
                                {busy === 'email' ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />} Email a password link instead
                            </button>
                        </div>
                    </div>
                )}
            </Section>
        </div>
    );
}

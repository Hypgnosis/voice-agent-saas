'use client';
// Phone line (ElevenLabs) for one business: create/update its phone agent,
// give it a number (admins): buy one from Telnyx, or connect a Telnyx or
// Twilio number you already have. Shows what number to forward to.
import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Hash, KeyRound, Loader2, Phone, RefreshCw, Search } from 'lucide-react';
import { Field, IconInput } from '@/components/app/ui';

const MODES = [
    ['telnyx_new', 'Get a new number'],
    ['telnyx_existing', 'Telnyx number I have'],
    ['twilio', 'Twilio number I have'],
];

const money = (n, currency = 'USD') => {
    try { return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n); } catch { return `${n} ${currency}`; }
};

export default function PhoneLinePanel({ businessId, getToken, isAdmin = false, onToast }) {
    const [st, setSt] = useState(null);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const [form, setForm] = useState({ phone_number: '', sid: '', token: '' });
    const [replacing, setReplacing] = useState(false);
    const [mode, setMode] = useState('');
    const [search, setSearch] = useState({ country: 'US', area_code: '', city: '' });
    const [results, setResults] = useState(null);
    const [existing, setExisting] = useState('');

    const call = useCallback(async (method, body) => {
        const token = await getToken();
        const res = await fetch(`/api/businesses/${businessId}/phone`, {
            method,
            headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
            body: body ? JSON.stringify(body) : undefined,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.ok === false) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
    }, [businessId, getToken]);

    useEffect(() => {
        let alive = true;
        call('GET').then((d) => alive && setSt(d)).catch((e) => alive && setError(e.message));
        return () => { alive = false; };
    }, [call]);

    const run = async (key, fn) => {
        setBusy(key);
        setError('');
        try { await fn(); } catch (e) { setError(e.message); }
        setBusy('');
    };

    const sync = () => run('sync', async () => {
        setSt(await call('POST', { action: 'sync' }));
        onToast?.('Phone agent updated');
    });

    const connected = (d, msg) => {
        setSt(d);
        setReplacing(false);
        setResults(null);
        onToast?.(msg);
    };

    const connectTwilio = (e) => {
        e.preventDefault();
        run('connect', async () => {
            const d = await call('POST', { action: 'connect_twilio', ...form });
            setForm({ phone_number: '', sid: '', token: '' });
            connected(d, 'Phone number connected');
        });
    };

    const searchNumbers = (e) => {
        e.preventDefault();
        run('search', async () => {
            const d = await call('POST', { action: 'telnyx_search', ...search });
            setResults(d);
        });
    };

    const buy = (n) => {
        const price = `${money(n.monthly_cost, n.currency)} a month${n.upfront_cost ? ` plus ${money(n.upfront_cost, n.currency)} upfront` : ''}`;
        if (!window.confirm(`Buy ${n.phone_number} from Telnyx for ${price}, and connect it to this agent?`)) return;
        run(`buy:${n.phone_number}`, async () => {
            const d = await call('POST', { action: 'telnyx_buy', phone_number: n.phone_number, ...search });
            connected(d, d.pending_number ? 'Purchase started. Telnyx is finishing it.' : `${n.phone_number} is now answering`);
        });
    };

    const attach = (e) => {
        e.preventDefault();
        run('attach', async () => {
            const d = await call('POST', { action: 'telnyx_attach', phone_number: existing });
            setExisting('');
            connected(d, 'Phone number connected');
        });
    };

    const check = () => run('check', async () => {
        const d = await call('POST', { action: 'telnyx_check' });
        setSt(d);
        onToast?.(d.waiting ? 'Telnyx is still working on it' : 'Phone number connected');
    });

    if (!st && !error) return <div className="skeleton h-24" />;
    if (st && !st.configured) {
        return <p className="text-sm text-ink-mute">ElevenLabs isn&apos;t connected yet. Add <code className="font-mono text-ink-soft">ELEVENLABS_API_KEY</code> to the server environment.</p>;
    }

    const activeMode = mode || (st?.telnyx ? 'telnyx_new' : 'twilio');
    const showConnect = isAdmin && st?.agent_id && (!st.phone_number || replacing) && !st.pending_number;

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 text-sm">
                    <p className="flex items-center gap-2 text-ink">
                        <span className={`dot ${st?.agent_id ? 'bg-ok' : 'bg-ink-mute/60'}`} />
                        {st?.agent_id ? 'Phone agent ready' : 'No phone agent yet'}
                        {st?.synced_at && <span className="text-xs text-ink-mute">· updated {new Date(st.synced_at).toLocaleString()}</span>}
                    </p>
                    {st?.agent_id && (
                        <p className="flex items-center gap-2 text-ink-soft">
                            <span className={`dot ${st.can_book ? 'bg-ok' : 'bg-warn'}`} />
                            {st.can_book ? 'Books into Cal.com' : 'Takes messages only (add the Cal.com key and event type to let it book)'}
                        </p>
                    )}
                </div>
                <button type="button" onClick={sync} disabled={!!busy} className="btn btn-secondary btn-sm">
                    {busy === 'sync' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                    {st?.agent_id ? 'Update phone agent' : 'Create phone agent'}
                </button>
            </div>

            {st?.pending_number && (
                <div className="rounded-xl border border-warn/25 bg-warn/[0.06] p-4">
                    <p className="flex items-center gap-2 text-sm font-medium text-warn"><AlertTriangle size={15} /> Telnyx is finishing the purchase of <span className="font-mono">{st.pending_number.phone_number}</span></p>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                        {st.pending_number.requirements_met === false
                            ? 'This number needs documents or an address. Open the Telnyx portal (Numbers → My Number Orders), complete them, then check again.'
                            : 'This usually takes a minute. Check again shortly.'}
                    </p>
                    <button type="button" onClick={check} disabled={!!busy} className="btn btn-secondary btn-sm mt-3">
                        {busy === 'check' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Check again
                    </button>
                </div>
            )}

            {st?.phone_number && !replacing ? (
                <div className="rounded-xl border border-ok/25 bg-ok/[0.06] p-4">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ok">
                        <CheckCircle2 size={15} /> Answering on <span className="font-mono">{st.phone_number}</span>
                        {st.provider && <span className="chip text-ink-soft">{st.provider === 'telnyx' ? 'Telnyx' : 'Twilio'}</span>}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                        To have it answer the business&apos;s existing line, set call forwarding on that line to this number: forward when busy or unanswered for after-hours help, or forward all calls.
                    </p>
                    {isAdmin && (
                        <button type="button" onClick={() => setReplacing(true)} className="btn btn-ghost btn-sm -ml-2 mt-2">Use a different number</button>
                    )}
                </div>
            ) : showConnect ? (
                <div className="space-y-4 border-t border-line pt-5">
                    <p className="text-sm text-ink-soft">
                        {replacing ? `Connect the new number. It replaces ${st.phone_number} for this agent.` : 'Give this agent a phone number.'}
                    </p>
                    <div role="tablist" aria-label="Where the number comes from" className="inline-flex flex-wrap rounded-full border border-line bg-white/[0.02] p-1">
                        {MODES.map(([id, label]) => (
                            <button key={id} type="button" role="tab" aria-selected={activeMode === id} onClick={() => { setMode(id); setError(''); }}
                                className={`h-8 rounded-full px-3.5 text-[0.8125rem] font-medium ${activeMode === id ? 'bg-white/[0.1] text-ink' : 'text-ink-mute hover:text-ink'}`}>
                                {label}
                            </button>
                        ))}
                    </div>

                    {activeMode !== 'twilio' && !st.telnyx && (
                        <p className="rounded-xl border border-line bg-white/[0.02] px-3.5 py-3 text-xs leading-relaxed text-ink-mute">
                            Telnyx isn&apos;t connected yet. Add <code className="font-mono text-ink-soft">TELNYX_API_KEY</code> to the server environment, then reload this page.
                        </p>
                    )}

                    {activeMode === 'telnyx_new' && st.telnyx && (
                        <>
                            <form onSubmit={searchNumbers} className="grid gap-3 sm:grid-cols-[7rem_8rem_1fr_auto] sm:items-end">
                                <Field label="Country">
                                    <select className="field" value={search.country} onChange={(e) => setSearch((s) => ({ ...s, country: e.target.value }))}>
                                        <option value="US">US</option>
                                        <option value="CA">Canada</option>
                                        <option value="MX">Mexico</option>
                                    </select>
                                </Field>
                                <Field label="Area code"><input className="field field-mono" inputMode="numeric" value={search.area_code} onChange={(e) => setSearch((s) => ({ ...s, area_code: e.target.value }))} placeholder={search.country === 'MX' ? '999' : '856'} /></Field>
                                <Field label="City (optional)"><input className="field" value={search.city} onChange={(e) => setSearch((s) => ({ ...s, city: e.target.value }))} placeholder={search.country === 'MX' ? 'Mérida' : 'Philadelphia'} /></Field>
                                <button type="submit" disabled={!!busy} className="btn btn-primary btn-sm h-10">
                                    {busy === 'search' ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} Search
                                </button>
                            </form>
                            {results && (
                                <div className="space-y-2">
                                    {results.balance && <p className="text-xs text-ink-mute">Telnyx balance: <span className="num text-ink-soft">{money(results.balance.balance, results.balance.currency)}</span></p>}
                                    {results.numbers.length === 0 ? (
                                        <p className="text-sm text-ink-mute">No numbers found there. Try another area code, or leave it empty.</p>
                                    ) : (
                                        <ul className="divide-y divide-line rounded-xl border border-line">
                                            {results.numbers.map((n) => (
                                                <li key={n.phone_number} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                                                    <span className="min-w-0">
                                                        <span className="block font-mono text-sm text-ink">{n.phone_number}</span>
                                                        <span className="block text-xs text-ink-mute">{n.region || '—'} · {money(n.monthly_cost, n.currency)}/mo{n.upfront_cost ? ` + ${money(n.upfront_cost, n.currency)} upfront` : ''}</span>
                                                    </span>
                                                    <button type="button" onClick={() => buy(n)} disabled={!!busy} className="btn btn-secondary btn-sm">
                                                        {busy === `buy:${n.phone_number}` ? <Loader2 size={14} className="animate-spin" /> : <Phone size={14} />} Buy and connect
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            )}
                            <p className="field-hint">Bought on your Telnyx account and routed straight to this agent. Mexican numbers may ask for an address or documents in the Telnyx portal first.</p>
                        </>
                    )}

                    {activeMode === 'telnyx_existing' && st.telnyx && (
                        <form onSubmit={attach} className="flex flex-wrap items-end gap-3">
                            <Field label="Number in your Telnyx account" className="min-w-[14rem] flex-1"><IconInput icon={Phone} mono value={existing} onChange={(e) => setExisting(e.target.value)} placeholder="+15551234567" /></Field>
                            <button type="submit" disabled={!!busy || !existing.trim()} className="btn btn-primary btn-sm h-10">
                                {busy === 'attach' && <Loader2 size={14} className="animate-spin" />} Connect number
                            </button>
                        </form>
                    )}

                    {activeMode === 'twilio' && (
                        <form onSubmit={connectTwilio} className="space-y-4">
                            <p className="text-xs text-ink-mute">The credentials go straight to ElevenLabs and aren&apos;t stored here.</p>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <Field label="Twilio number"><IconInput icon={Phone} mono value={form.phone_number} onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))} placeholder="+529991234567" /></Field>
                                <Field label="Account SID"><IconInput icon={Hash} mono value={form.sid} onChange={(e) => setForm((f) => ({ ...f, sid: e.target.value }))} placeholder="AC…" /></Field>
                                <Field label="Auth token"><IconInput icon={KeyRound} mono type="password" value={form.token} onChange={(e) => setForm((f) => ({ ...f, token: e.target.value }))} placeholder="••••••••" /></Field>
                            </div>
                            <button type="submit" disabled={!!busy || !form.phone_number || !form.sid || !form.token} className="btn btn-primary btn-sm">
                                {busy === 'connect' && <Loader2 size={14} className="animate-spin" />} Connect number
                            </button>
                        </form>
                    )}

                    {replacing && <button type="button" onClick={() => { setReplacing(false); setResults(null); }} className="btn btn-ghost btn-sm">Cancel</button>}
                </div>
            ) : !st?.agent_id ? (
                <p className="text-xs text-ink-mute">Create the phone agent first. It uses this agent&apos;s greeting, knowledge base and calendar.</p>
            ) : !st?.phone_number && !st?.pending_number ? (
                <p className="text-xs text-ink-mute">Your administrator connects the phone number.</p>
            ) : null}

            {!st?.webhook_ready && st?.agent_id && <p className="text-xs text-warn">Call transcripts won&apos;t reach the dashboard until ELEVENLABS_WEBHOOK_SECRET is set on the server.</p>}
            {error && <p role="alert" className="rounded-xl border border-bad/25 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>}
        </div>
    );
}

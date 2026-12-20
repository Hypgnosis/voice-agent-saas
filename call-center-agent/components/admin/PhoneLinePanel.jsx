'use client';
// Phone line (ElevenLabs) for one business: create/update its phone agent,
// connect a Twilio number (admins), and show what number to forward to.
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Hash, KeyRound, Loader2, Phone, RefreshCw } from 'lucide-react';
import { Field, IconInput } from '@/components/app/ui';

export default function PhoneLinePanel({ businessId, getToken, isAdmin = false, onToast }) {
    const [st, setSt] = useState(null);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const [form, setForm] = useState({ phone_number: '', sid: '', token: '' });
    const [replacing, setReplacing] = useState(false);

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

    const sync = async () => {
        setBusy('sync');
        setError('');
        try {
            setSt(await call('POST', { action: 'sync' }));
            onToast?.('Phone agent updated');
        } catch (e) { setError(e.message); }
        setBusy('');
    };

    const connect = async (e) => {
        e.preventDefault();
        setBusy('connect');
        setError('');
        try {
            setSt(await call('POST', { action: 'connect_twilio', ...form }));
            setForm({ phone_number: '', sid: '', token: '' });
            setReplacing(false);
            onToast?.('Phone number connected');
        } catch (err) { setError(err.message); }
        setBusy('');
    };

    if (!st && !error) return <div className="skeleton h-24" />;
    if (st && !st.configured) {
        return <p className="text-sm text-ink-mute">ElevenLabs isn&apos;t connected yet. Add <code className="font-mono text-ink-soft">ELEVENLABS_API_KEY</code> to the server environment.</p>;
    }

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

            {st?.phone_number && !replacing ? (
                <div className="rounded-xl border border-ok/25 bg-ok/[0.06] p-4">
                    <p className="flex items-center gap-2 text-sm font-medium text-ok"><CheckCircle2 size={15} /> Answering on <span className="font-mono">{st.phone_number}</span></p>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                        To have it answer the business&apos;s existing line, set call forwarding on that line to this number: forward when busy or unanswered for after-hours help, or forward all calls.
                    </p>
                    {isAdmin && (
                        <button type="button" onClick={() => setReplacing(true)} className="btn btn-ghost btn-sm -ml-2 mt-2">Use a different number</button>
                    )}
                </div>
            ) : isAdmin && st?.agent_id ? (
                <form onSubmit={connect} className="space-y-4 border-t border-line pt-5">
                    <p className="text-sm text-ink-soft">
                        {replacing ? `Connect the new number. It replaces ${st.phone_number} for this agent.` : 'Connect a Twilio number.'} The credentials go straight to ElevenLabs and aren&apos;t stored here.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Twilio number"><IconInput icon={Phone} mono value={form.phone_number} onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))} placeholder="+529991234567" /></Field>
                        <Field label="Account SID"><IconInput icon={Hash} mono value={form.sid} onChange={(e) => setForm((f) => ({ ...f, sid: e.target.value }))} placeholder="AC…" /></Field>
                        <Field label="Auth token"><IconInput icon={KeyRound} mono type="password" value={form.token} onChange={(e) => setForm((f) => ({ ...f, token: e.target.value }))} placeholder="••••••••" /></Field>
                    </div>
                    <div className="flex items-center gap-2">
                        <button type="submit" disabled={!!busy || !form.phone_number || !form.sid || !form.token} className="btn btn-primary btn-sm">
                            {busy === 'connect' && <Loader2 size={14} className="animate-spin" />} Connect number
                        </button>
                        {replacing && <button type="button" onClick={() => setReplacing(false)} className="btn btn-ghost btn-sm">Cancel</button>}
                    </div>
                </form>
            ) : !st?.agent_id ? (
                <p className="text-xs text-ink-mute">Create the phone agent first. It uses this agent&apos;s greeting, knowledge base and calendar.</p>
            ) : (
                <p className="text-xs text-ink-mute">Your administrator connects the phone number.</p>
            )}

            {!st?.webhook_ready && st?.agent_id && <p className="text-xs text-warn">Call transcripts won&apos;t reach the dashboard until ELEVENLABS_WEBHOOK_SECRET is set on the server.</p>}
            {error && <p role="alert" className="rounded-xl border border-bad/25 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>}
        </div>
    );
}

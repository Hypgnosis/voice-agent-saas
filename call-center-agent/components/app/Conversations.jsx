'use client';
// Turns raw call_logs rows into conversations and shows them as transcripts.
// Web/voice rows hold one line each (caller or agent); WhatsApp rows hold a
// full exchange. Rows from the same channel (and phone, for WhatsApp) that are
// close together in time are treated as one conversation.
import { useMemo, useState } from 'react';
import { AlertTriangle, Globe, Loader2, MessageCircle, MessagesSquare, Mic, Phone, RefreshCw, Search } from 'lucide-react';
import { EmptyState, timeAgo } from './ui';

const GAP_MS = { whatsapp: 30 * 60e3, default: 10 * 60e3 };

export function groupConversations(logs = []) {
    const rows = [...logs].filter((l) => l?.timestamp).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const open = new Map();
    const convos = [];
    for (const r of rows) {
        const channel = r.channel || 'iframe';
        // Phone calls carry their own conversation id; other channels are grouped by time.
        const key = r.conversation_id ? `conv:${r.conversation_id}` : channel === 'whatsapp' ? `wa:${r.caller_phone || 'unknown'}` : `web:${channel}`;
        const t = new Date(r.timestamp).getTime();
        let c = open.get(key);
        if (!c || (!r.conversation_id && t - c.lastAt > (GAP_MS[channel] || GAP_MS.default))) {
            c = { id: r.id || `${key}:${t}`, channel, phone: r.caller_phone || '', startAt: t, lastAt: t, turns: [], escalated: false };
            open.set(key, c);
            convos.push(c);
        }
        c.lastAt = t;
        if (r.escalated) c.escalated = true;
        if (r.caller_text) c.turns.push({ role: 'caller', text: r.caller_text, at: r.timestamp, audio: r.incoming_type === 'audio' });
        if (r.agent_text) c.turns.push({ role: 'agent', text: r.agent_text, at: r.timestamp });
    }
    return convos.sort((a, b) => b.lastAt - a.lastAt);
}

export function summarize(logs = []) {
    const convos = groupConversations(logs);
    const wa = convos.filter((c) => c.channel === 'whatsapp').length;
    return {
        messages: logs.length,
        conversations: convos.length,
        whatsapp: wa,
        web: convos.length - wa,
        followUps: convos.filter((c) => c.escalated).length,
        lastAt: logs.reduce((m, l) => (l.timestamp > m ? l.timestamp : m), ''),
        convos,
    };
}

const CHANNEL = {
    whatsapp: { label: 'WhatsApp', icon: MessageCircle },
    iframe: { label: 'Website voice', icon: Globe },
    voice: { label: 'Voice', icon: Mic },
    phone: { label: 'Phone call', icon: Phone },
};
const channelInfo = (c) => CHANNEL[c] || { label: c || 'Web', icon: Globe };

function fmt(t) {
    return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function ConversationRow({ c, active, onClick }) {
    const info = channelInfo(c.channel);
    const first = c.turns.find((x) => x.role === 'caller')?.text || c.turns[0]?.text || '';
    return (
        <button
            type="button"
            onClick={onClick}
            className={`w-full rounded-xl px-3 py-3 text-left ${active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}
        >
            <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-sm text-ink">
                    <info.icon size={14} className="shrink-0 text-ink-mute" />
                    <span className="truncate">{c.phone ? `+${String(c.phone).replace(/^\+/, '')}` : info.label}</span>
                </span>
                <span className="shrink-0 text-[11px] text-ink-mute">{timeAgo(new Date(c.lastAt).toISOString())}</span>
            </div>
            <p className="mt-1 line-clamp-1 pl-[22px] text-[0.8125rem] text-ink-mute">{first}</p>
            {c.escalated && (
                <span className="ml-[22px] mt-2 inline-flex items-center gap-1 rounded-full bg-warn/12 px-2 py-0.5 text-[10px] font-medium text-warn">
                    <AlertTriangle size={10} /> Needs follow-up
                </span>
            )}
        </button>
    );
}

export function Transcript({ c }) {
    const info = channelInfo(c.channel);
    return (
        <div className="flex h-full flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2 text-sm text-ink">
                    <info.icon size={15} className="text-ink-mute" /> {info.label}
                    {c.phone && <span className="font-mono text-xs text-ink-mute">+{String(c.phone).replace(/^\+/, '')}</span>}
                </div>
                <span className="text-xs text-ink-mute num">{fmt(c.startAt)}</span>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
                {c.turns.map((t, i) => (
                    <div key={i} className={`flex ${t.role === 'agent' ? 'justify-start' : 'justify-end'}`}>
                        <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-[0.875rem] leading-relaxed ${
                                t.role === 'agent' ? 'rounded-tl-md border border-violet/20 bg-violet/[0.08] text-ink' : 'rounded-tr-md bg-white/[0.06] text-ink-soft'
                            }`}
                        >
                            {t.audio && <span className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-wider text-ink-mute"><Mic size={10} /> Voice note</span>}
                            {t.text}
                        </div>
                    </div>
                ))}
                {c.escalated && (
                    <p className="mx-auto flex w-fit items-center gap-1.5 rounded-full border border-warn/25 bg-warn/10 px-3 py-1 text-xs text-warn">
                        <AlertTriangle size={12} /> The agent flagged this for a person to follow up
                    </p>
                )}
            </div>
        </div>
    );
}

export default function Conversations({ logs, loading, onRefresh }) {
    const [filter, setFilter] = useState('all');
    const [q, setQ] = useState('');
    const [picked, setPicked] = useState(null);
    const convos = useMemo(() => groupConversations(logs), [logs]);
    const list = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return convos.filter((c) => {
            if (filter === 'whatsapp' && c.channel !== 'whatsapp') return false;
            if (filter === 'web' && (c.channel === 'whatsapp' || c.channel === 'phone')) return false;
            if (filter === 'phone' && c.channel !== 'phone') return false;
            if (filter === 'follow' && !c.escalated) return false;
            if (!needle) return true;
            return c.phone.includes(needle) || c.turns.some((t) => t.text.toLowerCase().includes(needle));
        });
    }, [convos, filter, q]);
    const current = list.find((c) => c.id === picked) || list[0] || null;

    return (
        <div className="panel overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
                <div className="flex gap-1">
                    {[['all', 'All'], ['web', 'Website'], ['whatsapp', 'WhatsApp'], ['phone', 'Phone'], ['follow', 'Follow-up']].map(([id, label]) => (
                        <button key={id} type="button" onClick={() => setFilter(id)} className={`btn btn-sm ${filter === id ? 'btn-secondary' : 'btn-ghost'}`}>{label}</button>
                    ))}
                </div>
                <div className="relative ml-auto min-w-[180px] flex-1 sm:max-w-[240px]">
                    <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transcripts" className="field h-8 py-0 pl-8 text-[0.8125rem]" />
                </div>
                {onRefresh && (
                    <button type="button" onClick={onRefresh} disabled={loading} className="btn btn-ghost btn-sm btn-icon" aria-label="Refresh">
                        {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                    </button>
                )}
            </div>

            {loading && !logs.length ? (
                <div className="space-y-3 p-5">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14" />)}</div>
            ) : !list.length ? (
                <EmptyState
                    icon={MessagesSquare}
                    title={convos.length ? 'Nothing matches' : 'No conversations yet'}
                    body={convos.length ? 'Try another filter or search term.' : 'When customers talk to the agent on the website or WhatsApp, the transcripts appear here.'}
                />
            ) : (
                <div className="grid md:h-[560px] md:grid-cols-[300px_1fr]">
                    <div className="max-h-[320px] space-y-0.5 overflow-y-auto border-b border-line p-2 md:max-h-none md:border-b-0 md:border-r">
                        {list.map((c) => <ConversationRow key={c.id} c={c} active={current?.id === c.id} onClick={() => setPicked(c.id)} />)}
                    </div>
                    <div className="min-h-[360px] md:min-h-0">{current && <Transcript c={current} />}</div>
                </div>
            )}
        </div>
    );
}

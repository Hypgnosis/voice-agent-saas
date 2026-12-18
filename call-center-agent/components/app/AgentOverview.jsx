'use client';
// The first thing you see for an agent: how it's doing (from real logs),
// and the three things you do most: talk to it, embed it, edit its website.
import { useMemo } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Code2, Globe, MessagesSquare, Mic } from 'lucide-react';
import Orb from '@/components/brand/Orb';
import { ConversationRow, summarize } from './Conversations';
import { EmptyState, Section, Stat, timeAgo } from './ui';

export default function AgentOverview({ business, logs, logsLoading, onOpenConversations, onCopyEmbed, websiteHref }) {
    const s = useMemo(() => summarize(logs), [logs]);
    const recent = s.convos.slice(0, 4);

    return (
        <div className="space-y-5">
            <div className="panel relative overflow-hidden p-6 sm:p-7">
                <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 w-[260px] opacity-40 sm:-right-6 sm:-top-20 sm:w-[340px] sm:opacity-90">
                    <Orb follow={false} level={0.15} />
                </div>
                <div className="relative max-w-md">
                    <p className="text-sm text-ink-mute">Your agent</p>
                    <h2 className="display mt-1 text-[2rem] leading-tight text-ink sm:text-[2.4rem]">{business.name}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        {business.greeting ? <>Greets callers with <span className="text-ink">&ldquo;{business.greeting}&rdquo;</span></> : 'No greeting set yet.'}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-2">
                        <Link href={`/agent/${business.slug}`} target="_blank" className="btn btn-live"><Mic size={15} /> Talk to it</Link>
                        {onCopyEmbed && <button type="button" onClick={onCopyEmbed} className="btn btn-secondary"><Code2 size={15} /> Copy embed code</button>}
                        {websiteHref && <Link href={websiteHref} className="btn btn-secondary"><Globe size={15} /> Website</Link>}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Conversations" value={logsLoading && !logs.length ? '·' : s.conversations} hint="In the latest 100 messages" />
                <Stat label="On WhatsApp" value={logsLoading && !logs.length ? '·' : s.whatsapp} hint={`${s.web} on the website`} />
                <Stat label="Needs follow-up" value={logsLoading && !logs.length ? '·' : s.followUps} tone={s.followUps ? 'warn' : undefined} hint="Flagged by the agent" />
                <Stat label="Last activity" value={s.lastAt ? timeAgo(s.lastAt) : 'None yet'} hint={s.lastAt ? new Date(s.lastAt).toLocaleDateString() : 'No messages recorded'} />
            </div>

            <Section
                title="Recent conversations"
                icon={MessagesSquare}
                actions={recent.length ? <button type="button" onClick={onOpenConversations} className="btn btn-ghost btn-sm">View all <ArrowUpRight size={14} /></button> : null}
            >
                {logsLoading && !logs.length ? (
                    <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
                ) : recent.length ? (
                    <div className="-mx-2 space-y-0.5">{recent.map((c) => <ConversationRow key={c.id} c={c} onClick={onOpenConversations} />)}</div>
                ) : (
                    <EmptyState icon={MessagesSquare} title="No conversations yet" body="Talk to the agent yourself, or share its website, and the first transcripts land here." />
                )}
            </Section>
        </div>
    );
}

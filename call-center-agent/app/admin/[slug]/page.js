'use client';
import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { Loader2, MessageSquare, CalendarDays, KeyRound, Hash, Bot, LayoutGrid, Radio, MessagesSquare, Globe, Phone } from 'lucide-react';
import { auth } from '@/lib/firebase/client';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import AppShell, { NavItem } from '@/components/app/AppShell';
import AgentOverview from '@/components/app/AgentOverview';
import PhoneLinePanel from '@/components/admin/PhoneLinePanel';
import Conversations from '@/components/app/Conversations';
import { Field, GateScreen, IconInput, SaveBar, Section, SecretStatus, StatusPill, TIMEZONES, useToast } from '@/components/app/ui';

// ═══════════════════════════════════════════════════════════════════════════
// CLIENT DASHBOARD — Firebase Auth protected. Every API call carries the
// user's Firebase ID token; the API checks the user owns this business.
// ═══════════════════════════════════════════════════════════════════════════
const NAV = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'agent', label: 'Agent', icon: Bot },
    { id: 'channels', label: 'Channels', icon: Radio },
    { id: 'conversations', label: 'Conversations', icon: MessagesSquare },
];

export default function ClientDashboard({ params }) {
    const { slug } = use(params);
    const [business, setBusiness] = useState(null);
    const [original, setOriginal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [accessDenied, setAccessDenied] = useState(false);
    const [logs, setLogs] = useState([]);
    const [logsLoading, setLogsLoading] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);
    const [tab, setTab] = useState('overview');
    const [showToast, toastNode] = useToast();

    const fetchLogs = useCallback(async (bizId, token) => {
        setLogsLoading(true);
        try {
            const t = token || await auth.currentUser.getIdToken(true);
            const res = await fetch(`/api/businesses/${bizId}/logs`, { headers: { 'Authorization': `Bearer ${t}` } });
            const data = await res.json();
            setLogs(Array.isArray(data) ? data : []);
        } catch {
            setLogs([]);
        }
        setLogsLoading(false);
    }, []);

    const fetchBusiness = useCallback(async (token) => {
        setLoading(true);
        try {
            const res = await fetch(`/api/portal/${slug}`, { headers: { 'Authorization': `Bearer ${token}` } });
            if (res.status === 403 || res.status === 401) {
                setAccessDenied(true);
                setLoading(false);
                return;
            }
            const data = await res.json();
            if (res.ok) {
                setBusiness(data);
                setOriginal(JSON.stringify(data));
                fetchLogs(data.id, token);
            }
        } catch {
            showToast('Failed to load your dashboard', 'error');
        }
        setLoading(false);
    }, [slug, fetchLogs, showToast]);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                setAccessDenied(true);
                setLoading(false);
                return;
            }
            setCurrentUser(user);
            fetchBusiness(await user.getIdToken());
        });
        return () => unsubscribe();
    }, [fetchBusiness]);

    const getToken = useCallback(() => currentUser.getIdToken(true), [currentUser]);
    const handleChange = useCallback((field, value) => setBusiness((prev) => ({ ...prev, [field]: value })), []);
    const handleIntegrationChange = useCallback((field, value) => setBusiness((prev) => ({ ...prev, integrations: { ...prev.integrations, [field]: value } })), []);
    const dirty = business && original !== JSON.stringify(business);

    const saveChanges = async () => {
        setSaving(true);
        try {
            const token = await currentUser.getIdToken(true);
            const res = await fetch(`/api/portal/${slug}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({
                    knowledge_base: business.knowledge_base,
                    greeting: business.greeting,
                    description: business.description,
                    timezone: business.timezone,
                    integrations: {
                        calendar_api_key: business.integrations?.calendar_api_key || '',
                        calendar_id: business.integrations?.calendar_id || '',
                        event_type_id: business.integrations?.event_type_id || '',
                        gemini_api_key: business.integrations?.gemini_api_key || '',
                        whatsapp_access_token: business.integrations?.whatsapp_access_token || '',
                    },
                }),
            });
            if (res.ok) {
                showToast('Changes saved');
                setOriginal(JSON.stringify(business));
            } else {
                const data = await res.json().catch(() => ({}));
                showToast(data.error || 'Save failed', 'error');
            }
        } catch {
            showToast('Network error', 'error');
        }
        setSaving(false);
    };

    const copyEmbed = () => {
        navigator.clipboard.writeText(`<iframe src="https://${window.location.host}/embed/${business.slug}" width="100%" height="600px" style="border:none; border-radius:12px; overflow:hidden;" allow="microphone"></iframe>`);
        showToast('Embed code copied');
    };

    const handleSignOut = async () => {
        await signOut(auth);
        window.location.href = '/portal';
    };

    if (accessDenied) return <GateScreen state="denied" title="Session expired" body="Your session ended, or this account doesn't have access to this agent." cta="Return to sign in" />;
    if (loading || !business) return <GateScreen state="checking" />;

    const IC = 'field';
    const sidebar = (
        <div className="space-y-6">
            <div className="rounded-xl border border-line bg-white/[0.02] p-3">
                <p className="truncate text-sm font-medium text-ink">{business.name}</p>
                <div className="mt-2"><StatusPill active={business.active} /></div>
            </div>
            <div className="space-y-0.5">
                {NAV.map((n) => <NavItem key={n.id} icon={n.icon} label={n.label} active={tab === n.id} onClick={() => setTab(n.id)} />)}
                <NavItem icon={Globe} label="Website builder" href={`/admin/${slug}/website`} />
            </div>
        </div>
    );

    return (
        <AppShell sidebar={sidebar} email={currentUser?.email} onSignOut={handleSignOut} subtitle="Client portal">
            {toastNode}
            <div className="mx-auto max-w-5xl px-5 pb-28 pt-6 sm:px-8 sm:pt-10">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-sm text-ink-mute">{NAV.find((n) => n.id === tab)?.label}</p>
                        <h1 className="display mt-1 text-[2.2rem] leading-tight sm:text-[2.6rem]">{business.name}</h1>
                    </div>
                    {tab !== 'overview' && tab !== 'conversations' && (
                        <button type="button" onClick={saveChanges} disabled={saving || !dirty} className="btn btn-primary btn-sm">
                            {saving && <Loader2 size={14} className="animate-spin" />} Save
                        </button>
                    )}
                </div>

                <div className="mt-8 animate-fade" key={tab}>
                    {tab === 'overview' && (
                        <AgentOverview
                            business={business}
                            logs={logs}
                            logsLoading={logsLoading}
                            onOpenConversations={() => setTab('conversations')}
                            onCopyEmbed={copyEmbed}
                            websiteHref={`/admin/${slug}/website`}
                        />
                    )}

                    {tab === 'agent' && (
                        <div className="space-y-4">
                            <Section title="Personality" icon={Bot} description="How the agent introduces your business.">
                                <div className="space-y-4">
                                    <Field label="Business description"><textarea rows={3} value={business.description || ''} onChange={(e) => handleChange('description', e.target.value)} className={`${IC} resize-y`} /></Field>
                                    <Field label="Greeting" hint="The first thing it says when someone starts a conversation."><textarea rows={2} value={business.greeting || ''} onChange={(e) => handleChange('greeting', e.target.value)} className={`${IC} resize-y`} /></Field>
                                </div>
                            </Section>
                            <Section
                                title="Knowledge base"
                                icon={MessageSquare}
                                description="The agent's memory. Services, prices, hours, policies, FAQs. It only answers from what's here."
                                actions={<span className="text-xs text-ink-mute num">{(business.knowledge_base || '').length.toLocaleString()} characters</span>}
                            >
                                <textarea rows={18} value={business.knowledge_base || ''} onChange={(e) => handleChange('knowledge_base', e.target.value)} className={`${IC} field-mono resize-y`} />
                            </Section>
                        </div>
                    )}

                    {tab === 'channels' && (
                        <div className="space-y-4">
                            <Section title="WhatsApp" icon={Phone}>
                                <div className="space-y-4">
                                    <div>
                                        <p className="field-label">Meta phone number ID</p>
                                        <p className="font-mono text-sm text-ink-soft">{business.whatsapp_number_id || 'Not linked yet. Your administrator connects the number.'}</p>
                                    </div>
                                    <Field label="Your own WhatsApp token">
                                        <IconInput icon={KeyRound} mono type="password" value={business.integrations?.whatsapp_access_token || ''} onChange={(e) => handleIntegrationChange('whatsapp_access_token', e.target.value)} placeholder={business.integrations?.whatsapp_access_token_masked || 'EAAG…'} />
                                    </Field>
                                    <SecretStatus configured={Boolean(business.integrations?.whatsapp_access_token_masked)}>
                                        {business.integrations?.whatsapp_access_token_masked
                                            ? `Saved: ${business.integrations.whatsapp_access_token_masked}. Enter a new value to replace it.`
                                            : 'Not set. Messages send under the platform account. Add your own Meta token to bill and rate-limit under yours.'}
                                    </SecretStatus>
                                </div>
                            </Section>

                            <Section title="Phone line" icon={Phone} description="Your receptionist can also answer phone calls, in English and Spanish.">
                                <PhoneLinePanel businessId={business.id} getToken={getToken} onToast={showToast} />
                            </Section>

                            <Section title="Calendar" icon={CalendarDays} description="Lets the agent check times and book in Cal.com.">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Timezone">
                                        <select value={business.timezone || 'America/Merida'} onChange={(e) => handleChange('timezone', e.target.value)} className={IC}>
                                            {TIMEZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                        </select>
                                    </Field>
                                    <Field label="Calendar ID or email"><input type="text" value={business.integrations?.calendar_id || ''} onChange={(e) => handleIntegrationChange('calendar_id', e.target.value)} placeholder="clinic@gmail.com" className={IC} /></Field>
                                    <div>
                                        <Field label="Cal.com API key">
                                            <IconInput icon={KeyRound} mono type="password" value={business.integrations?.calendar_api_key || ''} onChange={(e) => handleIntegrationChange('calendar_api_key', e.target.value)} placeholder={business.integrations?.calendar_api_key_masked || 'cal_live_…'} />
                                        </Field>
                                        <SecretStatus configured={Boolean(business.integrations?.calendar_api_key_masked)}>
                                            {business.integrations?.calendar_api_key_masked ? `Saved: ${business.integrations.calendar_api_key_masked}` : 'Not set.'}
                                        </SecretStatus>
                                    </div>
                                    <Field label="Cal.com event type ID" hint="Cal.com → Event Types → ID. Needed for bookings.">
                                        <IconInput icon={Hash} mono value={business.integrations?.event_type_id || ''} onChange={(e) => handleIntegrationChange('event_type_id', e.target.value)} placeholder="123456" />
                                    </Field>
                                </div>
                            </Section>

                            <Section title="AI key" icon={KeyRound} description="Optional: run conversations on your own Google account.">
                                <Field label="Gemini API key">
                                    <IconInput icon={KeyRound} mono type="password" value={business.integrations?.gemini_api_key || ''} onChange={(e) => handleIntegrationChange('gemini_api_key', e.target.value)} placeholder={business.integrations?.gemini_api_key_masked || 'AIzaSy…'} />
                                </Field>
                                <SecretStatus configured={Boolean(business.integrations?.gemini_api_key_masked)}>
                                    {business.integrations?.gemini_api_key_masked
                                        ? `Saved: ${business.integrations.gemini_api_key_masked}. Enter a new value to replace it.`
                                        : 'Not set. Conversations run under the platform key.'}
                                </SecretStatus>
                            </Section>
                        </div>
                    )}

                    {tab === 'conversations' && <Conversations logs={logs} loading={logsLoading} onRefresh={() => fetchLogs(business.id)} />}
                </div>

                <p className="mt-10 text-center text-xs text-ink-mute">
                    Need a hand? <Link href="/#demo" className="text-ink-soft underline decoration-line-strong underline-offset-4 hover:text-ink">Contact High ArchyTech</Link>
                </p>
            </div>
            <SaveBar visible={Boolean(dirty)} saving={saving} onSave={saveChanges} onDiscard={() => setBusiness(JSON.parse(original))} />
        </AppShell>
    );
}

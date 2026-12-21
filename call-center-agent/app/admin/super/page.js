'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
    Plus, Loader2, AlertTriangle, MessageSquare, Phone, CalendarDays, KeyRound, Hash, LayoutGrid, Inbox,
    Search, Bot, Radio, MessagesSquare, Sparkles, ArrowRight, Mail, Building2, Globe, ClipboardList, UserRound, PencilLine,
} from 'lucide-react';
import { auth } from '@/lib/firebase/client';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import WhatsAppConnectionPanel from '@/components/admin/WhatsAppConnectionPanel';
import PhoneLinePanel from '@/components/admin/PhoneLinePanel';
import QuestionnaireLinks from '@/components/admin/QuestionnaireLinks';
import OwnerAccessPanel from '@/components/admin/OwnerAccessPanel';
import Questionnaire from '@/components/onboarding/Questionnaire';
import Finish from '@/components/onboarding/Finish';
import AppShell, { NavItem } from '@/components/app/AppShell';
import AgentOverview from '@/components/app/AgentOverview';
import Conversations from '@/components/app/Conversations';
import { EmptyState, Field, GateScreen, IconInput, SaveBar, Section, SecretStatus, StatusPill, Tabs, TIMEZONES, useToast, timeAgo } from '@/components/app/ui';

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN GATE — Firebase Auth + RBAC
// ═══════════════════════════════════════════════════════════════════════════
function AdminGate({ onAuthenticated }) {
    const [checking, setChecking] = useState(true);
    const [denied, setDenied] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                setDenied(true);
                setChecking(false);
                return;
            }
            try {
                const idToken = await user.getIdToken();
                const res = await fetch('/api/auth/verify-master', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${idToken}`, 'Content-Type': 'application/json' },
                });
                if (res.ok) onAuthenticated(user, idToken);
                else setDenied(true);
            } catch {
                setDenied(true);
            }
            setChecking(false);
        });
        return () => unsubscribe();
    }, [onAuthenticated]);

    if (checking) return <GateScreen state="checking" />;
    if (denied) return <GateScreen state="denied" title="Administrators only" body="Sign in with an administrator account to open the command center." />;
    return null;
}

const EMPTY_AGENT = {
    name: '',
    slug: '',
    description: '',
    phone_number: '',
    knowledge_base: '',
    greeting: 'Hello, thank you for calling. How can I assist you today?',
    voice_en: 'en-US-AriaNeural',
    voice_es: 'es-MX-DaliaNeural',
    language: 'auto',
    whatsapp_number_id: '',
    whatsapp_access_token: '',
    timezone: 'America/Merida',
    calendar_api_key: '',
    calendar_id: '',
    event_type_id: '',
    gemini_api_key: '',
};

const TABS = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'agent', label: 'Agent', icon: Bot },
    { id: 'channels', label: 'Channels', icon: Radio },
    { id: 'keys', label: 'Keys', icon: KeyRound },
    { id: 'owner', label: 'Owner', icon: UserRound },
    { id: 'conversations', label: 'Conversations', icon: MessagesSquare },
];

const GUIDED_KEY = 'reysponde:guided';
const GUIDED_START = { submitting: false, error: '', result: null, build: null };

export default function SuperAdminPage() {
    const [authenticated, setAuthenticated] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);
    const handleAuthenticated = useCallback((user) => {
        setCurrentUser(user);
        setAuthenticated(true);
    }, []);
    if (!authenticated) return <AdminGate onAuthenticated={handleAuthenticated} />;
    return <Dashboard currentUser={currentUser} />;
}

const generateSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

function Dashboard({ currentUser }) {
    const [businesses, setBusinesses] = useState([]);
    const [selected, setSelected] = useState(null);
    const [original, setOriginal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [view, setView] = useState('home'); // home | agent | create | demo | links
    const [createMode, setCreateMode] = useState('guided'); // guided questionnaire | blank form
    const [guided, setGuided] = useState(GUIDED_START);
    const [tab, setTab] = useState('overview');
    const [newAgent, setNewAgent] = useState({ ...EMPTY_AGENT });
    const [apiError, setApiError] = useState(null);
    const [logs, setLogs] = useState([]);
    const [logsLoading, setLogsLoading] = useState(false);
    const [demoRequests, setDemoRequests] = useState([]);
    const [demoRequestsLoading, setDemoRequestsLoading] = useState(false);
    const [query, setQuery] = useState('');
    const [showToast, toastNode] = useToast();

    const getToken = useCallback(async () => {
        if (!currentUser) throw new Error('Not authenticated');
        return await currentUser.getIdToken(true);
    }, [currentUser]);

    const fetchBusinesses = useCallback(async () => {
        setLoading(true);
        setApiError(null);
        try {
            const token = await getToken();
            const res = await fetch('/api/businesses', { headers: { 'Authorization': `Bearer ${token}` } });
            const data = await res.json();
            if (res.ok) {
                const list = Array.isArray(data) ? data : [];
                setBusinesses(list);
                setLoading(false);
                return list;
            }
            setApiError(data.error || 'Failed to fetch agents');
        } catch {
            setApiError('Network error: cannot reach the API');
        }
        setLoading(false);
        return null;
    }, [getToken]);

    useEffect(() => {
        let cancelled = false;
        (async () => { if (!cancelled) await fetchBusinesses(); })();
        return () => { cancelled = true; };
    }, [fetchBusinesses]);

    const fetchLogs = async (bizId) => {
        setLogsLoading(true);
        try {
            const token = await getToken();
            const res = await fetch(`/api/businesses/${bizId}/logs`, { headers: { 'Authorization': `Bearer ${token}` } });
            const data = await res.json();
            setLogs(Array.isArray(data) ? data : []);
        } catch {
            setLogs([]);
            showToast('Failed to load conversations', 'error');
        }
        setLogsLoading(false);
    };

    const fetchDemoRequests = async () => {
        setDemoRequestsLoading(true);
        try {
            const token = await getToken();
            const res = await fetch('/api/demo-requests', { headers: { 'Authorization': `Bearer ${token}` } });
            const data = await res.json();
            setDemoRequests(Array.isArray(data) ? data : []);
        } catch {
            showToast('Failed to load demo requests', 'error');
        }
        setDemoRequestsLoading(false);
    };

    const handleSelect = (biz) => {
        setSelected({ ...biz });
        setOriginal(JSON.stringify(biz));
        setView('agent');
        setTab('overview');
        setLogs([]);
        fetchLogs(biz.id);
    };

    const openDemoRequests = () => {
        setSelected(null);
        setView('demo');
        fetchDemoRequests();
    };

    const openCreateForm = () => {
        setSelected(null);
        setView('create');
        setCreateMode('guided');
        setGuided(GUIDED_START);
        setNewAgent({ ...EMPTY_AGENT });
    };

    const openLinks = () => {
        setSelected(null);
        setView('links');
    };

    // Opens an agent by id, reloading the list first if it's brand new.
    const openBusinessById = async (id) => {
        let biz = businesses.find((b) => b.id === id);
        if (!biz) biz = (await fetchBusinesses())?.find((b) => b.id === id);
        if (biz) handleSelect(biz);
        else showToast('That agent is paused or no longer exists', 'error');
    };

    // Guided "New agent": the same questionnaire businesses get by link.
    const submitGuided = async (answers) => {
        setGuided((g) => ({ ...g, submitting: true, error: '' }));
        try {
            const token = await getToken();
            const res = await fetch('/api/onboarding/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ answers }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Could not create the agent');
            try { window.localStorage.removeItem(GUIDED_KEY); } catch { /* ignore */ }
            setGuided({ ...GUIDED_START, result: data });
            window.scrollTo({ top: 0 });
            fetchBusinesses();
            const res2 = await fetch('/api/onboarding/build', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${await getToken()}` },
                body: JSON.stringify({ business_id: data.business_id }),
            });
            const built = await res2.json().catch(() => ({}));
            setGuided((g) => ({ ...g, build: res2.ok ? built : { error: built.error || 'The site could not be written.' } }));
        } catch (e) {
            setGuided((g) => ({ ...g, submitting: false, error: e.message }));
        }
    };

    const handleChange = useCallback((field, value) => setSelected((prev) => ({ ...prev, [field]: value })), []);
    const handleIntegration = useCallback((field, value) => setSelected((prev) => ({ ...prev, integrations: { ...prev.integrations, [field]: value } })), []);
    const handleNewAgentChange = useCallback((field, value) => setNewAgent((prev) => ({ ...prev, [field]: value })), []);

    const dirty = view === 'agent' && selected && original !== JSON.stringify(selected);

    const createAgent = async () => {
        if (!newAgent.name.trim()) {
            showToast('Agent name is required', 'error');
            return;
        }
        const slug = newAgent.slug.trim() || generateSlug(newAgent.name);
        setSaving(true);
        try {
            const token = await getToken();
            const res = await fetch('/api/businesses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ ...newAgent, slug }),
            });
            const data = await res.json();
            if (res.ok) {
                showToast(`${newAgent.name} is live`);
                setView('home');
                setNewAgent({ ...EMPTY_AGENT });
                fetchBusinesses();
            } else {
                showToast(data.error || 'Failed to create agent', 'error');
            }
        } catch {
            showToast('Network error', 'error');
        }
        setSaving(false);
    };

    const updateAgent = async () => {
        if (!selected?.name.trim()) {
            showToast('Agent name is required', 'error');
            return;
        }
        setSaving(true);
        try {
            const token = await getToken();
            const res = await fetch(`/api/businesses/${selected.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(selected),
            });
            const data = await res.json();
            if (res.ok) {
                showToast('Changes saved');
                setOriginal(JSON.stringify(selected));
                fetchBusinesses();
            } else {
                showToast(data.error || 'Failed to update agent', 'error');
            }
        } catch {
            showToast('Network error', 'error');
        }
        setSaving(false);
    };

    const copyEmbed = (slug) => {
        navigator.clipboard.writeText(`<iframe src="https://${window.location.host}/embed/${slug}" width="100%" height="600px" style="border:none; border-radius:12px; overflow:hidden;" allow="microphone"></iframe>`);
        showToast('Embed code copied');
    };

    const handleSignOut = async () => {
        await signOut(auth);
        window.location.href = '/';
    };

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? businesses.filter((b) => `${b.name} ${b.slug}`.toLowerCase().includes(q)) : businesses;
    }, [businesses, query]);

    const sidebar = (
        <div className="space-y-6">
            <div className="space-y-0.5">
                <NavItem icon={LayoutGrid} label="All agents" active={view === 'home'} onClick={() => { setSelected(null); setView('home'); }} count={businesses.length} />
                <NavItem icon={ClipboardList} label="Questionnaires" active={view === 'links'} onClick={openLinks} />
                <NavItem icon={Inbox} label="Demo requests" active={view === 'demo'} onClick={openDemoRequests} />
                <NavItem icon={Plus} label="New agent" active={view === 'create'} onClick={openCreateForm} />
            </div>
            <div>
                <p className="px-2.5 pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-mute">Agents</p>
                <div className="relative mb-2 px-0.5">
                    <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
                    <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an agent" className="field h-8 py-0 pl-8 text-[0.8125rem]" />
                </div>
                {loading ? (
                    <div className="space-y-1.5 px-1">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-8" />)}</div>
                ) : apiError ? (
                    <p className="flex items-start gap-2 px-2.5 py-2 text-xs text-warn"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> {apiError}</p>
                ) : (
                    <div className="space-y-0.5">
                        {filtered.map((biz) => (
                            <NavItem
                                key={biz.id}
                                label={biz.name}
                                dot={biz.active ? 'bg-ok' : 'bg-ink-mute/60'}
                                active={view === 'agent' && selected?.id === biz.id}
                                onClick={() => handleSelect(biz)}
                            />
                        ))}
                        {!filtered.length && <p className="px-2.5 py-2 text-xs text-ink-mute">{businesses.length ? 'No match' : 'No agents yet'}</p>}
                    </div>
                )}
            </div>
        </div>
    );

    const IC = 'field';

    return (
        <AppShell sidebar={sidebar} email={currentUser?.email} onSignOut={handleSignOut} subtitle="Command center">
            {toastNode}

            {view === 'home' && (
                <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="text-sm text-ink-mute">Command center</p>
                            <h1 className="display mt-1 text-[2.4rem] leading-tight sm:text-[3rem]">Your agents</h1>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={openLinks} className="btn btn-secondary"><ClipboardList size={16} /> Send a questionnaire</button>
                            <button type="button" onClick={openCreateForm} className="btn btn-primary"><Plus size={16} /> New agent</button>
                        </div>
                    </div>
                    <div className="mt-8">
                        {loading ? (
                            <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div>
                        ) : apiError ? (
                            <div className="panel"><EmptyState icon={AlertTriangle} title="Couldn't load agents" body={apiError} action={<button type="button" onClick={fetchBusinesses} className="btn btn-secondary">Try again</button>} /></div>
                        ) : businesses.length === 0 ? (
                            <div className="panel"><EmptyState icon={Bot} title="No agents yet" body="Create the first agent: give it a name, paste what it should know, and it's ready to talk." action={<button type="button" onClick={openCreateForm} className="btn btn-primary"><Plus size={16} /> New agent</button>} /></div>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {filtered.map((biz, i) => (
                                    <button
                                        key={biz.id}
                                        type="button"
                                        onClick={() => handleSelect(biz)}
                                        className="panel group p-5 text-left hover:border-line-strong animate-rise"
                                        style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="truncate text-[1.05rem] font-medium text-ink">{biz.name}</p>
                                                <p className="mt-0.5 truncate font-mono text-xs text-ink-mute">/{biz.slug}</p>
                                            </div>
                                            <StatusPill active={biz.active} />
                                        </div>
                                        <div className="mt-5 flex flex-wrap items-center gap-2">
                                            <span className={`chip ${biz.whatsapp_number_id ? 'text-ink-soft' : 'text-ink-mute/70'}`}><Phone size={11} /> {biz.whatsapp_number_id ? 'WhatsApp linked' : 'No WhatsApp'}</span>
                                            <span className={`chip ${biz.integrations?.has_calendar_key ? 'text-ink-soft' : 'text-ink-mute/70'}`}><CalendarDays size={11} /> {biz.integrations?.has_calendar_key ? 'Calendar linked' : 'No calendar'}</span>
                                            {biz.source === 'questionnaire' && <span className="chip text-ink-soft"><ClipboardList size={11} /> From questionnaire</span>}
                                            <ArrowRight size={16} className="ml-auto text-ink-mute group-hover:translate-x-0.5 group-hover:text-ink" />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {view === 'demo' && (
                <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8 sm:py-12">
                    <div className="flex items-end justify-between gap-4">
                        <div>
                            <p className="text-sm text-ink-mute">From the website</p>
                            <h1 className="display mt-1 text-[2.4rem] leading-tight">Demo requests</h1>
                        </div>
                        <button type="button" onClick={fetchDemoRequests} disabled={demoRequestsLoading} className="btn btn-secondary btn-sm">
                            {demoRequestsLoading ? <Loader2 size={14} className="animate-spin" /> : null} Refresh
                        </button>
                    </div>
                    <div className="mt-8 space-y-3">
                        {demoRequestsLoading && demoRequests.length === 0 ? (
                            [0, 1, 2].map((i) => <div key={i} className="skeleton h-24" />)
                        ) : demoRequests.length === 0 ? (
                            <div className="panel"><EmptyState icon={Inbox} title="No requests yet" body="When someone books a demo on the website, it lands here." /></div>
                        ) : demoRequests.map((req) => (
                            <article key={req.id} className="panel p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <p className="font-medium text-ink">{req.name}</p>
                                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-soft"><Building2 size={13} className="text-ink-mute" /> {req.company}</p>
                                    </div>
                                    <span className="text-xs text-ink-mute" title={req.created_at ? new Date(req.created_at).toLocaleString() : ''}>{timeAgo(req.created_at)}</span>
                                </div>
                                {req.message && <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-ink-soft">{req.message}</p>}
                                <a href={`mailto:${req.email}`} className="btn btn-secondary btn-sm mt-4"><Mail size={14} /> {req.email}</a>
                            </article>
                        ))}
                    </div>
                </div>
            )}

            {view === 'links' && <QuestionnaireLinks getToken={getToken} onToast={showToast} onOpenBusiness={openBusinessById} />}

            {view === 'create' && guided.result && (
                <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8 sm:py-12">
                    <Finish
                        mode="admin"
                        lang={guided.result.lang}
                        result={guided.result}
                        build={guided.build}
                        onOpenAgent={() => openBusinessById(guided.result.business_id)}
                        builderHref={`/admin/${guided.result.slug}/website`}
                        onAnother={openCreateForm}
                    />
                </div>
            )}

            {view === 'create' && !guided.result && (
                <div className="mx-auto max-w-3xl px-5 py-8 pb-24 sm:px-8 sm:py-12">
                    <div role="tablist" aria-label="How to create the agent" className="mb-8 inline-flex rounded-full border border-line bg-white/[0.02] p-1">
                        {[['guided', 'Guided questionnaire', ClipboardList], ['blank', 'Blank form', PencilLine]].map(([id, label, Icon]) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={createMode === id}
                                onClick={() => setCreateMode(id)}
                                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-medium ${createMode === id ? 'bg-white/[0.1] text-ink' : 'text-ink-mute hover:text-ink'}`}
                            >
                                <Icon size={14} /> {label}
                            </button>
                        ))}
                    </div>
                    {createMode === 'guided' ? (
                        <Questionnaire mode="admin" initialLang="en" storageKey={GUIDED_KEY} onSubmit={submitGuided} submitting={guided.submitting} submitError={guided.error} />
                    ) : (
                    <>
                    <p className="text-sm text-ink-mute">New agent</p>
                    <h1 className="display mt-1 text-[2.4rem] leading-tight">Deploy an agent</h1>
                    <p className="mt-2 text-ink-soft">Name it, tell it what the business does, and connect its channels. Everything can be changed later.</p>

                    <div className="mt-8 space-y-4">
                        <Section title="Identity" icon={Sparkles}>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Agent name">
                                    <input type="text" value={newAgent.name} onChange={(e) => { handleNewAgentChange('name', e.target.value); if (!newAgent.slug) handleNewAgentChange('slug', generateSlug(e.target.value)); }} placeholder="Aethos Medical" className={IC} autoFocus />
                                </Field>
                                <Field label="URL slug" hint={`Agent page: /agent/${newAgent.slug || generateSlug(newAgent.name) || 'slug'}`}>
                                    <input type="text" value={newAgent.slug || generateSlug(newAgent.name)} onChange={(e) => handleNewAgentChange('slug', e.target.value)} placeholder="auto" className={`${IC} field-mono`} />
                                </Field>
                            </div>
                            <Field className="mt-4" label="Business phone number" hint="The number the agent offers when it needs to hand a caller to a person. Leave blank to say the team will follow up.">
                                <IconInput icon={Phone} mono value={newAgent.phone_number} onChange={(e) => handleNewAgentChange('phone_number', e.target.value)} placeholder="+1 (555) 123-4567" />
                            </Field>
                        </Section>

                        <Section title="Personality" icon={Bot} description="How it introduces the business and itself.">
                            <div className="space-y-4">
                                <Field label="Business description">
                                    <textarea rows={4} value={newAgent.description} onChange={(e) => handleNewAgentChange('description', e.target.value)} placeholder="Describe the business this agent represents." className={`${IC} resize-y`} />
                                </Field>
                                <Field label="Greeting">
                                    <textarea rows={2} value={newAgent.greeting} onChange={(e) => handleNewAgentChange('greeting', e.target.value)} className={`${IC} resize-y`} />
                                </Field>
                            </div>
                        </Section>

                        <Section title="Knowledge base" icon={MessageSquare} description="Services, prices, hours, FAQs. The agent only answers from what's here.">
                            <textarea rows={12} value={newAgent.knowledge_base} onChange={(e) => handleNewAgentChange('knowledge_base', e.target.value)} placeholder={'SERVICES & PRICES\n- Service A: $XX\n\nHOURS\n- Mon-Fri: 9am - 5pm'} className={`${IC} field-mono resize-y`} />
                        </Section>

                        <Section title="Voice and language" icon={Radio}>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <Field label="Primary language">
                                    <select value={newAgent.language} onChange={(e) => handleNewAgentChange('language', e.target.value)} className={IC}>
                                        <option value="auto">Detect automatically</option>
                                        <option value="en-US">English (US)</option>
                                        <option value="es-MX">Spanish (MX)</option>
                                    </select>
                                </Field>
                                <Field label="English voice"><input type="text" value={newAgent.voice_en} onChange={(e) => handleNewAgentChange('voice_en', e.target.value)} className={`${IC} field-mono`} /></Field>
                                <Field label="Spanish voice"><input type="text" value={newAgent.voice_es} onChange={(e) => handleNewAgentChange('voice_es', e.target.value)} className={`${IC} field-mono`} /></Field>
                            </div>
                        </Section>

                        <Section title="WhatsApp" icon={Phone} description="Optional. Connect it now or later from the agent's Channels tab.">
                            <div className="space-y-4">
                                <Field label="Meta phone number ID"><IconInput icon={Hash} mono value={newAgent.whatsapp_number_id} onChange={(e) => handleNewAgentChange('whatsapp_number_id', e.target.value)} placeholder="123456789012345" /></Field>
                                <Field label="Client's own WhatsApp token" hint="Encrypted with AES-256-GCM. Leave blank to use the platform token.">
                                    <IconInput icon={KeyRound} mono type="password" value={newAgent.whatsapp_access_token} onChange={(e) => handleNewAgentChange('whatsapp_access_token', e.target.value)} placeholder="EAAG…" />
                                </Field>
                            </div>
                        </Section>

                        <Section title="Calendar" icon={CalendarDays} description="Lets the agent book appointments in Cal.com.">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Timezone">
                                    <select value={newAgent.timezone} onChange={(e) => handleNewAgentChange('timezone', e.target.value)} className={IC}>
                                        {TIMEZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                    </select>
                                </Field>
                                <Field label="Calendar ID or email"><input type="text" value={newAgent.calendar_id} onChange={(e) => handleNewAgentChange('calendar_id', e.target.value)} placeholder="clinic@gmail.com" className={IC} /></Field>
                                <Field label="Cal.com API key" hint="Encrypted before storage."><IconInput icon={KeyRound} mono type="password" value={newAgent.calendar_api_key} onChange={(e) => handleNewAgentChange('calendar_api_key', e.target.value)} placeholder="cal_live_…" /></Field>
                                <Field label="Cal.com event type ID"><IconInput icon={Hash} mono value={newAgent.event_type_id} onChange={(e) => handleNewAgentChange('event_type_id', e.target.value)} placeholder="123456" /></Field>
                            </div>
                        </Section>

                        <Section title="AI key" icon={KeyRound} description="Optional. Bills inference to the client's own Google account.">
                            <Field label="Gemini API key" hint="Encrypted with AES-256-GCM. Leave blank to use the platform key.">
                                <IconInput icon={KeyRound} mono type="password" value={newAgent.gemini_api_key} onChange={(e) => handleNewAgentChange('gemini_api_key', e.target.value)} placeholder="AIzaSy…" />
                            </Field>
                        </Section>
                    </div>

                    <div className="mt-8 flex items-center justify-between">
                        <button type="button" onClick={() => setView('home')} className="btn btn-ghost">Cancel</button>
                        <button type="button" onClick={createAgent} disabled={saving || !newAgent.name.trim()} className="btn btn-primary btn-lg">
                            {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} {saving ? 'Deploying' : 'Deploy agent'}
                        </button>
                    </div>
                    </>
                    )}
                </div>
            )}

            {view === 'agent' && selected && (
                <div className="mx-auto max-w-5xl px-5 pb-28 pt-6 sm:px-8 sm:pt-10">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                            <div className="flex items-center gap-3">
                                <h1 className="truncate text-2xl font-medium tracking-[-0.02em] text-ink sm:text-[1.75rem]">{selected.name || 'Untitled agent'}</h1>
                                <StatusPill active={selected.active} />
                            </div>
                            <p className="mt-1 font-mono text-xs text-ink-mute">/agent/{selected.slug} · {selected.id}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Link href={`/admin/${selected.slug}/website`} className="btn btn-secondary btn-sm"><Globe size={14} /> Website builder</Link>
                            <button type="button" onClick={updateAgent} disabled={saving || !dirty} className="btn btn-primary btn-sm">
                                {saving && <Loader2 size={14} className="animate-spin" />} Save
                            </button>
                        </div>
                    </div>

                    <div className="mt-6">
                        <Tabs tabs={TABS} value={tab} onChange={setTab} />
                    </div>

                    <div className="mt-6 animate-fade" key={tab}>
                        {tab === 'overview' && (
                            <AgentOverview
                                business={selected}
                                logs={logs}
                                logsLoading={logsLoading}
                                onOpenConversations={() => setTab('conversations')}
                                onCopyEmbed={() => copyEmbed(selected.slug)}
                                websiteHref={`/admin/${selected.slug}/website`}
                            />
                        )}

                        {tab === 'agent' && (
                            <div className="space-y-4">
                                <Section title="Identity" icon={Sparkles}>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <Field label="Business name"><input type="text" value={selected.name || ''} onChange={(e) => handleChange('name', e.target.value)} className={IC} /></Field>
                                        <Field label="Slug"><input type="text" value={selected.slug || ''} onChange={(e) => handleChange('slug', e.target.value)} className={`${IC} field-mono`} /></Field>
                                    </div>
                                    <Field className="mt-4" label="Business phone number" hint="Offered when a caller needs a person. Leave blank to say the team will follow up.">
                                        <IconInput icon={Phone} mono value={selected.phone_number || ''} onChange={(e) => handleChange('phone_number', e.target.value)} placeholder="+1 (555) 123-4567" />
                                    </Field>
                                </Section>
                                <Section title="Personality" icon={Bot}>
                                    <div className="space-y-4">
                                        <Field label="Description"><textarea rows={3} value={selected.description || ''} onChange={(e) => handleChange('description', e.target.value)} className={`${IC} resize-y`} /></Field>
                                        <Field label="Greeting"><textarea rows={2} value={selected.greeting || ''} onChange={(e) => handleChange('greeting', e.target.value)} className={`${IC} resize-y`} /></Field>
                                    </div>
                                </Section>
                                <Section title="Knowledge base" icon={MessageSquare} description="The agent only answers from what's here." actions={<span className="text-xs text-ink-mute num">{(selected.knowledge_base || '').length.toLocaleString()} characters</span>}>
                                    <textarea rows={16} value={selected.knowledge_base || ''} onChange={(e) => handleChange('knowledge_base', e.target.value)} className={`${IC} field-mono resize-y`} />
                                </Section>
                                <Section title="Voice and language" icon={Radio}>
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <Field label="Primary language">
                                            <select value={selected.language || 'auto'} onChange={(e) => handleChange('language', e.target.value)} className={IC}>
                                                <option value="auto">Detect automatically</option>
                                                <option value="en-US">English (US)</option>
                                                <option value="es-MX">Spanish (MX)</option>
                                            </select>
                                        </Field>
                                        <Field label="English voice"><input type="text" value={selected.voice_en || ''} onChange={(e) => handleChange('voice_en', e.target.value)} className={`${IC} field-mono`} /></Field>
                                        <Field label="Spanish voice"><input type="text" value={selected.voice_es || ''} onChange={(e) => handleChange('voice_es', e.target.value)} className={`${IC} field-mono`} /></Field>
                                    </div>
                                </Section>
                            </div>
                        )}

                        {tab === 'channels' && (
                            <div className="space-y-4">
                                <Section title="WhatsApp" icon={Phone} description="Customers message the business number; the agent replies in text or with a voice note.">
                                    <div className="space-y-4">
                                        <Field label="Meta phone number ID"><IconInput icon={Hash} mono value={selected.whatsapp_number_id || ''} onChange={(e) => handleChange('whatsapp_number_id', e.target.value)} placeholder="123456789012345" /></Field>
                                        <Field label="Client's own WhatsApp token">
                                            <IconInput icon={KeyRound} mono type="password" value={selected.integrations?.whatsapp_access_token || ''} onChange={(e) => handleIntegration('whatsapp_access_token', e.target.value)} placeholder="Enter a new token to replace" />
                                        </Field>
                                        <SecretStatus configured={selected.integrations?.has_whatsapp_token}>
                                            {selected.integrations?.has_whatsapp_token ? 'Token saved (encrypted). Enter a new value to replace it; leave blank to keep it.' : 'Not set. Messages use the platform token.'}
                                        </SecretStatus>
                                        <WhatsAppConnectionPanel key={selected.id} businessId={selected.id} getToken={getToken} savedStatus={selected.whatsapp_status} />
                                    </div>
                                </Section>
                                <Section title="Phone line" icon={Phone} description="Answers calls with the same knowledge base, in English and Spanish (ElevenLabs).">
                                    <PhoneLinePanel key={`phone-${selected.id}`} businessId={selected.id} getToken={getToken} isAdmin onToast={showToast} />
                                </Section>
                                <Section title="Calendar" icon={CalendarDays} description="Lets the agent check times and book in Cal.com.">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <Field label="Timezone">
                                            <select value={selected.timezone || 'America/Merida'} onChange={(e) => handleChange('timezone', e.target.value)} className={IC}>
                                                {TIMEZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                            </select>
                                        </Field>
                                        <Field label="Calendar ID or email"><input type="text" value={selected.integrations?.calendar_id || ''} onChange={(e) => handleIntegration('calendar_id', e.target.value)} placeholder="clinic@gmail.com" className={IC} /></Field>
                                        <div>
                                            <Field label="Cal.com API key"><IconInput icon={KeyRound} mono type="password" value={selected.integrations?.calendar_api_key || ''} onChange={(e) => handleIntegration('calendar_api_key', e.target.value)} placeholder="Enter a new key to replace" /></Field>
                                            <SecretStatus configured={selected.integrations?.has_calendar_key}>{selected.integrations?.has_calendar_key ? 'Key saved (encrypted).' : 'Not set.'}</SecretStatus>
                                        </div>
                                        <Field label="Cal.com event type ID"><IconInput icon={Hash} mono value={selected.integrations?.event_type_id || ''} onChange={(e) => handleIntegration('event_type_id', e.target.value)} placeholder="123456" /></Field>
                                    </div>
                                </Section>
                            </div>
                        )}

                        {tab === 'keys' && (
                            <Section title="AI key" icon={KeyRound} description="Run this client's conversations on their own Google account.">
                                <Field label="Gemini API key"><IconInput icon={KeyRound} mono type="password" value={selected.integrations?.gemini_api_key || ''} onChange={(e) => handleIntegration('gemini_api_key', e.target.value)} placeholder="Enter a new key to replace" /></Field>
                                <SecretStatus configured={selected.integrations?.has_gemini_key}>
                                    {selected.integrations?.has_gemini_key ? 'Key saved (encrypted). Enter a new value to replace it; leave blank to keep it.' : 'Not set. Conversations use the platform key.'}
                                </SecretStatus>
                            </Section>
                        )}

                        {tab === 'owner' && <OwnerAccessPanel key={`owner-${selected.id}`} business={selected} getToken={getToken} onToast={showToast} />}

                        {tab === 'conversations' && <Conversations logs={logs} loading={logsLoading} onRefresh={() => fetchLogs(selected.id)} />}
                    </div>

                    <SaveBar visible={dirty} saving={saving} onSave={updateAgent} onDiscard={() => setSelected(JSON.parse(original))} />
                </div>
            )}
        </AppShell>
    );
}

'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Users, Plus, Loader2, ExternalLink, AlertTriangle, CheckCircle2, X, MessageSquare, Clock, Phone, CalendarDays, KeyRound, Hash, Shield, ArrowLeft, LogOut } from 'lucide-react';
import { auth } from '@/lib/firebase/client';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import WhatsAppConnectionPanel from '@/components/admin/WhatsAppConnectionPanel';

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN GATE — Firebase Auth + RBAC (replaces God Mode PIN)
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
                    headers: {
                        'Authorization': `Bearer ${idToken}`,
                        'Content-Type': 'application/json',
                    },
                });

                if (res.ok) {
                    onAuthenticated(user, idToken);
                } else {
                    setDenied(true);
                }
            } catch {
                setDenied(true);
            }
            setChecking(false);
        });
        return () => unsubscribe();
    }, [onAuthenticated]);

    if (checking) {
        return (
            <main className="min-h-screen bg-obsidian text-mercury font-sans flex items-center justify-center">
                <div className="text-center space-y-4">
                    <Loader2 size={24} className="animate-spin text-archytech-violet mx-auto" />
                    <p className="text-sm text-mercury/40">Verifying administrator credentials...</p>
                </div>
            </main>
        );
    }

    if (denied) {
        return (
            <main className="min-h-screen bg-obsidian text-mercury font-sans flex items-center justify-center relative">
                <div className="fixed top-6 left-6 z-20">
                    <Link href="/" className="back-btn">
                        <ArrowLeft size={16} />
                        Back to Home
                    </Link>
                </div>
                <div className="text-center space-y-6">
                    <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-400 mx-auto border border-red-500/20">
                        <Shield size={28} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold mb-2">Access Denied</h1>
                        <p className="text-sm text-mercury/40 max-w-sm">You must be signed in with an administrator account to access this panel.</p>
                    </div>
                    <Link href="/portal" className="inline-flex items-center gap-2 bg-archytech-violet/10 text-archytech-violet px-6 py-3 rounded-xl text-sm font-semibold border border-archytech-violet/20 hover:bg-archytech-violet/20 transition-colors">
                        Sign In
                    </Link>
                </div>
            </main>
        );
    }

    return null;
}


// ═══════════════════════════════════════════════════════════════════════════
// STYLE CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════
const IC = "w-full bg-obsidian border border-border-clinical rounded-lg px-3 py-2.5 text-sm text-mercury focus:border-archytech-violet/50 focus:outline-none transition-colors placeholder:text-mercury/20";
const LC = "block text-xs text-mercury/50 mb-1.5 font-medium uppercase tracking-wider";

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


export default function SuperAdminPage() {
    const [authenticated, setAuthenticated] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);

    const handleAuthenticated = useCallback((user, _token) => {
        setCurrentUser(user);
        setAuthenticated(true);
    }, []);

    if (!authenticated) {
        return <AdminGate onAuthenticated={handleAuthenticated} />;
    }

    return <Dashboard currentUser={currentUser} />;
}


// ═══════════════════════════════════════════════════════════════════════════
// FULL DASHBOARD (behind Firebase Auth + admin role)
// ═══════════════════════════════════════════════════════════════════════════
function Dashboard({ currentUser }) {
    const [businesses, setBusinesses] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [creating, setCreating] = useState(false);
    const [newAgent, setNewAgent] = useState({ ...EMPTY_AGENT });
    const [toast, setToast] = useState(null);
    const [apiError, setApiError] = useState(null);
    const [logs, setLogs] = useState([]);
    const [logsLoading, setLogsLoading] = useState(false);
    const [viewingDemoRequests, setViewingDemoRequests] = useState(false);
    const [demoRequests, setDemoRequests] = useState([]);
    const [demoRequestsLoading, setDemoRequestsLoading] = useState(false);

    /**
     * Returns a fresh Firebase ID Token for API calls.
     */
    const getToken = async () => {
        if (!currentUser) throw new Error('Not authenticated');
        return await currentUser.getIdToken(true);
    };

    useEffect(() => {
        fetchBusinesses();
    }, []);

    const showToast = useCallback((message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    }, []);

    const fetchBusinesses = async () => {
        setLoading(true);
        setApiError(null);
        try {
            const token = await getToken();
            const res = await fetch('/api/businesses', {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            const data = await res.json();
            if (res.ok) {
                setBusinesses(Array.isArray(data) ? data : []);
            } else {
                setApiError(data.error || 'Failed to fetch agents');
            }
        } catch (e) {
            setApiError('Network error — cannot reach API');
        }
        setLoading(false);
    };

    const fetchLogs = async (bizId) => {
        setLogsLoading(true);
        try {
            const token = await getToken();
            const res = await fetch(`/api/businesses/${bizId}/logs`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            const data = await res.json();
            setLogs(Array.isArray(data) ? data : []);
        } catch (e) {
            setLogs([]);
            showToast('Failed to load call logs', 'error');
        }
        setLogsLoading(false);
    };

    const handleSelect = (biz) => {
        setCreating(false);
        setViewingDemoRequests(false);
        setSelected({ ...biz });
        fetchLogs(biz.id);
    };

    const openDemoRequests = () => {
        setCreating(false);
        setSelected(null);
        setViewingDemoRequests(true);
        fetchDemoRequests();
    };

    const fetchDemoRequests = async () => {
        setDemoRequestsLoading(true);
        try {
            const token = await getToken();
            const res = await fetch('/api/demo-requests', {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            const data = await res.json();
            setDemoRequests(Array.isArray(data) ? data : []);
        } catch (e) {
            showToast('Failed to load demo requests', 'error');
        }
        setDemoRequestsLoading(false);
    };

    const handleChange = useCallback((field, value) => {
        setSelected(prev => ({ ...prev, [field]: value }));
    }, []);

    const handleNewAgentChange = useCallback((field, value) => {
        setNewAgent(prev => ({ ...prev, [field]: value }));
    }, []);

    const generateSlug = (name) => {
        return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    };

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
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({ ...newAgent, slug }),
            });
            const data = await res.json();
            if (res.ok) {
                showToast(`Agent "${newAgent.name}" created successfully!`);
                setCreating(false);
                setNewAgent({ ...EMPTY_AGENT });
                fetchBusinesses();
            } else {
                showToast(data.error || 'Failed to create agent', 'error');
            }
        } catch (e) {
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
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify(selected),
            });
            const data = await res.json();
            if (res.ok) {
                showToast(`Agent "${selected.name}" updated successfully!`);
                fetchBusinesses();
            } else {
                showToast(data.error || 'Failed to update agent', 'error');
            }
        } catch (e) {
            showToast('Network error', 'error');
        }
        setSaving(false);
    };

    const openCreateForm = () => {
        setSelected(null);
        setViewingDemoRequests(false);
        setCreating(true);
        setNewAgent({ ...EMPTY_AGENT });
    };

    const handleSignOut = async () => {
        await signOut(auth);
        window.location.href = '/';
    };

    return (
        <main className="min-h-screen bg-obsidian text-mercury font-sans">
            {/* Toast Notification */}
            {toast && (
                <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl border text-sm font-medium animate-[fadeIn_0.3s_ease] ${
                    toast.type === 'error'
                        ? 'bg-red-500/10 border-red-500/30 text-red-300'
                        : 'bg-green-500/10 border-green-500/30 text-green-300'
                }`}>
                    {toast.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                    {toast.message}
                    <button onClick={() => setToast(null)} className="ml-2 opacity-50 hover:opacity-100"><X size={14} /></button>
                </div>
            )}

            {/* Header */}
            <header className="border-b border-border-clinical px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link href="/" className="back-btn !p-2">
                        <ArrowLeft size={18} />
                    </Link>
                    <div className="flex items-center gap-3">
                        <Image
                            src="/sovereign-agent-logo.png"
                            alt="Sovereign Agent"
                            width={36}
                            height={36}
                            className="drop-shadow-[0_0_10px_rgba(139,92,246,0.3)]"
                        />
                        <div>
                            <h1 className="text-base font-bold tracking-tight">Sovereign Command — Administrator</h1>
                            <span className="text-[10px] text-archytech-violet/70 uppercase tracking-[0.2em]">Firebase Auth — {currentUser?.email}</span>
                        </div>
                    </div>
                </div>
                <button onClick={handleSignOut} className="text-xs text-mercury/40 hover:text-red-400 transition-colors flex items-center gap-1.5">
                    <LogOut size={12} /> Sign Out
                </button>
            </header>

            <div className="flex h-[calc(100vh-65px)]">
                {/* Sidebar */}
                <aside className="w-80 border-r border-border-clinical flex flex-col">
                    <div className="p-4 border-b border-border-clinical">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold">All Agents</h2>
                            <span className="text-xs text-mercury/40">{businesses.length}</span>
                        </div>
                        <button
                            onClick={openCreateForm}
                            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-archytech-violet/10 text-archytech-violet border border-archytech-violet/20 text-sm font-semibold hover:bg-archytech-violet/20 transition-colors"
                        >
                            <Plus size={16} /> Create New Agent
                        </button>
                        <button
                            onClick={openDemoRequests}
                            className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors mt-2 ${
                                viewingDemoRequests
                                    ? 'bg-archytech-violet/10 text-archytech-violet border border-archytech-violet/30'
                                    : 'bg-white/5 text-mercury/70 border border-white/10 hover:bg-white/10'
                            }`}
                        >
                            <MessageSquare size={16} /> Demo Requests
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4">
                        {loading ? (
                            <div className="flex items-center justify-center py-12 text-mercury/40">
                                <Loader2 size={20} className="animate-spin" />
                            </div>
                        ) : apiError ? (
                            <div className="text-center py-8 space-y-4">
                                <AlertTriangle size={24} className="mx-auto text-amber-400/60" />
                                <p className="text-sm text-amber-400/80">{apiError}</p>
                            </div>
                        ) : businesses.length === 0 ? (
                            <div className="text-center py-8 space-y-4">
                                <Users size={24} className="mx-auto text-mercury/30" />
                                <p className="text-sm text-mercury/40">No agents yet</p>
                                <button onClick={openCreateForm} className="px-4 py-2 rounded-lg bg-archytech-violet/10 text-archytech-violet border border-archytech-violet/20 text-xs font-semibold hover:bg-archytech-violet/20 transition-colors disabled:opacity-50">
                                    Create First Agent
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {businesses.map(biz => (
                                    <button
                                        key={biz.id}
                                        onClick={() => handleSelect(biz)}
                                        className={`w-full text-left p-3 rounded-xl transition-all ${
                                            selected?.id === biz.id
                                                ? 'bg-archytech-violet/10 border border-archytech-violet/30'
                                                : 'clinical-panel hover:border-mercury/20'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-2 h-2 rounded-full ${biz.active ? 'bg-green-400' : 'bg-red-400'}`} />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold truncate">{biz.name}</p>
                                                <p className="text-xs text-mercury/40 truncate">/{biz.slug}</p>
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </aside>

                {/* Main Content */}
                <section className="flex-1 overflow-y-auto p-8">
                    {viewingDemoRequests ? (
                        /* ─── DEMO REQUESTS ─── */
                        <div className="max-w-3xl mx-auto space-y-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold tracking-tight">Demo Requests</h2>
                                    <p className="text-sm text-mercury/50 mt-1">Leads captured from the landing page &quot;Request a Demo&quot; form.</p>
                                </div>
                                <button onClick={fetchDemoRequests} disabled={demoRequestsLoading} className="text-xs text-archytech-violet hover:text-archytech-violet/80 underline flex items-center gap-1">
                                    {demoRequestsLoading ? <Loader2 size={12} className="animate-spin" /> : <Clock size={12} />} Refresh
                                </button>
                            </div>
                            {demoRequestsLoading && demoRequests.length === 0 ? (
                                <div className="flex justify-center py-12 text-mercury/40"><Loader2 size={20} className="animate-spin" /></div>
                            ) : demoRequests.length === 0 ? (
                                <div className="text-center py-16 text-mercury/40 text-sm">No demo requests yet.</div>
                            ) : (
                                <div className="space-y-3">
                                    {demoRequests.map((req) => (
                                        <div key={req.id} className="clinical-panel p-5 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm font-semibold">{req.name} <span className="text-mercury/40 font-normal">— {req.company}</span></p>
                                                    <a href={`mailto:${req.email}`} className="text-xs text-archytech-violet hover:underline">{req.email}</a>
                                                </div>
                                                <span className="text-[10px] text-mercury/40 uppercase tracking-wider whitespace-nowrap">{req.created_at ? new Date(req.created_at).toLocaleString() : ''}</span>
                                            </div>
                                            {req.message && <p className="text-sm text-mercury/70 leading-relaxed pt-1 border-t border-white/5 mt-2">{req.message}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : creating ? (
                        /* ─── CREATE NEW AGENT FORM ─── */
                        <div className="max-w-3xl mx-auto space-y-8">
                            <div>
                                <h2 className="text-2xl font-bold tracking-tight">Deploy New Agent</h2>
                                <p className="text-sm text-mercury/50 mt-1">Configure a new autonomous voice agent from scratch.</p>
                            </div>

                            {/* Identity */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-2">Identity</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={LC}>Agent Name *</label>
                                        <input type="text" value={newAgent.name} onChange={(e) => { handleNewAgentChange('name', e.target.value); if (!newAgent.slug) handleNewAgentChange('slug', generateSlug(e.target.value)); }} placeholder="e.g. Aethos Medical" className={IC} />
                                    </div>
                                    <div>
                                        <label className={LC}>URL Slug *</label>
                                        <input type="text" value={newAgent.slug || generateSlug(newAgent.name)} onChange={(e) => handleNewAgentChange('slug', e.target.value)} placeholder="auto-generated" className={IC} />
                                        <p className="text-[10px] text-mercury/30 mt-1">Agent URL: /agent/{newAgent.slug || generateSlug(newAgent.name) || 'slug'}</p>
                                    </div>
                                </div>
                                <div>
                                    <label className={LC}>Business Phone Number</label>
                                    <div className="relative">
                                        <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="text" value={newAgent.phone_number} onChange={(e) => handleNewAgentChange('phone_number', e.target.value)} placeholder="e.g. +1 (555) 123-4567" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">The number the agent offers callers when it can&apos;t help and needs to hand off to a human. Leave blank to just say the team will follow up.</p>
                                </div>
                                <div>
                                    <label className={LC}>Meta WhatsApp Phone Number ID</label>
                                    <div className="relative">
                                        <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="text" value={newAgent.whatsapp_number_id} onChange={(e) => handleNewAgentChange('whatsapp_number_id', e.target.value)} placeholder="e.g. 123456789012345" className={IC + " pl-9 font-mono"} />
                                    </div>
                                </div>
                                <div>
                                    <label className={LC}>WhatsApp Access Token (this client's own)</label>
                                    <div className="relative">
                                        <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="password" value={newAgent.whatsapp_access_token} onChange={(e) => handleNewAgentChange('whatsapp_access_token', e.target.value)} placeholder="EAAG... — leave blank to use platform default" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">Encrypted via AES-256-GCM. Each client should bring their own token so messaging is billed/rate-limited under their own Meta account.</p>
                                </div>
                            </div>

                            {/* AI Credentials */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-2 flex items-center gap-2"><KeyRound size={14} /> AI Credentials</h3>
                                <div>
                                    <label className={LC}>Gemini API Key (this client's own)</label>
                                    <div className="relative">
                                        <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="password" value={newAgent.gemini_api_key} onChange={(e) => handleNewAgentChange('gemini_api_key', e.target.value)} placeholder="AIzaSy... — leave blank to use platform default" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">Encrypted via AES-256-GCM. Each client should bring their own key so inference is billed/rate-limited under their own Google account.</p>
                                </div>
                            </div>

                            {/* Description & Greeting */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-2">Personality</h3>
                                <div>
                                    <label className={LC}>Business Description</label>
                                    <textarea rows={4} value={newAgent.description} onChange={(e) => handleNewAgentChange('description', e.target.value)} placeholder="Describe the business this agent represents." className={IC + " resize-none"} />
                                </div>
                                <div>
                                    <label className={LC}>Greeting Message</label>
                                    <textarea rows={2} value={newAgent.greeting} onChange={(e) => handleNewAgentChange('greeting', e.target.value)} placeholder="The first thing the agent says" className={IC + " resize-none"} />
                                </div>
                            </div>

                            {/* Knowledge Base */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-2">Knowledge Base</h3>
                                <textarea rows={14} value={newAgent.knowledge_base} onChange={(e) => handleNewAgentChange('knowledge_base', e.target.value)} placeholder={`SERVICES & PRICES:\n- Service A: $XX\n\nHOURS:\n- Mon-Fri: 9am - 5pm`} className={IC + " resize-none font-mono text-xs"} />
                            </div>

                            {/* Voice & Language */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-2">Voice & Language</h3>
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <label className={LC}>Primary Language</label>
                                        <select value={newAgent.language} onChange={(e) => handleNewAgentChange('language', e.target.value)} className={IC}>
                                            <option value="auto">Auto-Detect</option>
                                            <option value="en-US">English (US)</option>
                                            <option value="es-MX">Spanish (MX)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LC}>English Voice</label>
                                        <input type="text" value={newAgent.voice_en} onChange={(e) => handleNewAgentChange('voice_en', e.target.value)} className={IC} />
                                    </div>
                                    <div>
                                        <label className={LC}>Spanish Voice</label>
                                        <input type="text" value={newAgent.voice_es} onChange={(e) => handleNewAgentChange('voice_es', e.target.value)} className={IC} />
                                    </div>
                                </div>
                            </div>

                            {/* Calendar Integrations */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-2 flex items-center gap-2"><CalendarDays size={14} /> Calendar Integrations</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={LC}>Timezone</label>
                                        <select value={newAgent.timezone} onChange={(e) => handleNewAgentChange('timezone', e.target.value)} className={IC}>
                                            <option value="America/Merida">America/Merida (CST)</option>
                                            <option value="America/Mexico_City">America/Mexico_City</option>
                                            <option value="America/New_York">America/New_York (EST)</option>
                                            <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                                            <option value="America/Chicago">America/Chicago (CST)</option>
                                            <option value="America/Bogota">America/Bogota (COT)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LC}>Calendar ID / Email</label>
                                        <input type="text" value={newAgent.calendar_id} onChange={(e) => handleNewAgentChange('calendar_id', e.target.value)} placeholder="e.g. clinic@gmail.com" className={IC} />
                                    </div>
                                </div>
                                <div>
                                    <label className={LC}>Booking API Key (Cal.com)</label>
                                    <div className="relative">
                                        <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="password" value={newAgent.calendar_api_key} onChange={(e) => handleNewAgentChange('calendar_api_key', e.target.value)} placeholder="cal_live_xxxxxx" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">Encrypted via AES-256-GCM before storage.</p>
                                </div>
                                <div>
                                    <label className={LC}>Event Type ID (Cal.com)</label>
                                    <div className="relative">
                                        <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="text" value={newAgent.event_type_id} onChange={(e) => handleNewAgentChange('event_type_id', e.target.value)} placeholder="e.g. 123456" className={IC + " pl-9 font-mono"} />
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-4 pb-12">
                                <button onClick={() => { setCreating(false); setNewAgent({ ...EMPTY_AGENT }); }} className="text-sm text-mercury/50 hover:text-mercury transition-colors">Cancel</button>
                                <button onClick={createAgent} disabled={saving || !newAgent.name.trim()} className="bg-archytech-violet text-white px-8 py-3 rounded-xl text-sm font-bold hover:bg-archytech-violet/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-[0_0_20px_rgba(139,92,246,0.3)]">
                                    {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                                    {saving ? 'Deploying...' : 'Deploy Agent'}
                                </button>
                            </div>
                        </div>
                    ) : !selected ? (
                        <div className="h-full flex flex-col items-center justify-center text-center">
                            <div className="w-16 h-16 rounded-2xl bg-archytech-violet/10 flex items-center justify-center text-archytech-violet mb-6"><Users size={28} /></div>
                            <h2 className="text-xl font-bold mb-2">Select an Agent</h2>
                            <p className="text-sm text-mercury/50 max-w-sm mb-6">Choose an agent from the sidebar to view its configuration, or create a new one.</p>
                            <button onClick={openCreateForm} className="bg-archytech-violet/10 text-archytech-violet px-5 py-2.5 rounded-lg text-sm font-semibold border border-archytech-violet/20 hover:bg-archytech-violet/20 transition-colors flex items-center gap-2">
                                <Plus size={16} /> Create New Agent
                            </button>
                        </div>
                    ) : (
                        /* ─── VIEW SELECTED AGENT ─── */
                        <div className="max-w-3xl mx-auto space-y-8">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold tracking-tight">{selected.name}</h2>
                                    <p className="text-sm text-mercury/50 mt-1">Agent URL: <code className="text-archytech-violet text-xs">/agent/{selected.slug}</code></p>
                                </div>
                                <div className="flex flex-wrap justify-end gap-2">
                                    <button onClick={() => { navigator.clipboard.writeText(`<iframe src="https://${window.location.host}/embed/${selected.slug}" width="100%" height="600px" style="border:none; border-radius:12px; overflow:hidden;" allow="microphone"></iframe>`); showToast("Iframe code copied!"); }} className="bg-mercury/10 text-mercury px-4 py-2 rounded-lg text-sm font-semibold border border-mercury/20 hover:bg-mercury/20 transition-colors flex items-center gap-2">Copy Iframe</button>
                                    <Link href={`/embed/${selected.slug}`} className="bg-archytech-violet/10 text-archytech-violet px-4 py-2 rounded-lg text-sm font-semibold border border-archytech-violet/20 hover:bg-archytech-violet/20 transition-colors flex items-center gap-2">Test Embed <ExternalLink size={14} /></Link>
                                    <Link href={`/agent/${selected.slug}`} className="bg-archytech-violet/10 text-archytech-violet px-4 py-2 rounded-lg text-sm font-semibold border border-archytech-violet/20 hover:bg-archytech-violet/20 transition-colors flex items-center gap-2">Test Agent <ExternalLink size={14} /></Link>
                                    <Link href={`/admin/${selected.slug}/website`} className="bg-archytech-violet text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-archytech-violet/80 transition-colors flex items-center gap-2">Website Builder</Link>
                                </div>
                            </div>

                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4">Core Configuration</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={LC}>Business Name</label>
                                        <input type="text" value={selected.name || ''} onChange={(e) => handleChange('name', e.target.value)} className={IC} />
                                    </div>
                                    <div>
                                        <label className={LC}>Slug</label>
                                        <input type="text" value={selected.slug || ''} onChange={(e) => handleChange('slug', e.target.value)} className={IC} />
                                    </div>
                                </div>
                                <div>
                                    <label className={LC}>Description</label>
                                    <textarea rows={3} value={selected.description || ''} onChange={(e) => handleChange('description', e.target.value)} className={IC + " resize-none"} />
                                </div>
                                <div>
                                    <label className={LC}>Greeting Message</label>
                                    <textarea rows={2} value={selected.greeting || ''} onChange={(e) => handleChange('greeting', e.target.value)} className={IC + " resize-none"} />
                                </div>
                                <div>
                                    <label className={LC}>Business Phone Number</label>
                                    <div className="relative">
                                        <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="text" value={selected.phone_number || ''} onChange={(e) => handleChange('phone_number', e.target.value)} placeholder="e.g. +1 (555) 123-4567" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">The number the agent offers callers when it can&apos;t help and needs to hand off to a human. Leave blank to just say the team will follow up.</p>
                                </div>
                            </div>

                            {/* WhatsApp Integration */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4 flex items-center gap-2"><Phone size={14} /> WhatsApp Integration</h3>
                                <div>
                                    <label className={LC}>Meta Phone Number ID</label>
                                    <div className="relative">
                                        <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="text" value={selected.whatsapp_number_id || ''} onChange={(e) => handleChange('whatsapp_number_id', e.target.value)} placeholder="e.g. 123456789012345" className={IC + " pl-9 font-mono"} />
                                    </div>
                                </div>
                                <div>
                                    <label className={LC}>WhatsApp Access Token (this client's own)</label>
                                    <div className="relative">
                                        <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="password" value={selected.integrations?.whatsapp_access_token || ''} onChange={(e) => { setSelected(prev => ({ ...prev, integrations: { ...prev.integrations, whatsapp_access_token: e.target.value } })); }} placeholder="Enter new token to replace" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">
                                        {selected.integrations?.has_whatsapp_token ? '✅ Token configured (encrypted) — enter a new value to replace. Leave blank to use platform default.' : 'Not configured — using platform default token.'}
                                    </p>
                                </div>
                                <WhatsAppConnectionPanel key={selected.id} businessId={selected.id} getToken={getToken} savedStatus={selected.whatsapp_status} />
                            </div>

                            {/* AI Credentials */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4 flex items-center gap-2"><KeyRound size={14} /> AI Credentials</h3>
                                <div>
                                    <label className={LC}>Gemini API Key (this client's own)</label>
                                    <div className="relative">
                                        <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="password" value={selected.integrations?.gemini_api_key || ''} onChange={(e) => { setSelected(prev => ({ ...prev, integrations: { ...prev.integrations, gemini_api_key: e.target.value } })); }} placeholder="Enter new key to replace" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">
                                        {selected.integrations?.has_gemini_key ? '✅ Key configured (encrypted) — enter a new value to replace. Leave blank to use platform default.' : 'Not configured — using platform default key.'}
                                    </p>
                                </div>
                            </div>

                            <div className="clinical-panel p-6">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4">Knowledge Base</h3>
                                <textarea rows={12} value={selected.knowledge_base || ''} onChange={(e) => handleChange('knowledge_base', e.target.value)} className={IC + " resize-none font-mono text-xs"} />
                            </div>

                            <div className="clinical-panel p-6">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4">Voice & Language</h3>
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <label className={LC}>Primary Language</label>
                                        <select value={selected.language || 'auto'} onChange={(e) => handleChange('language', e.target.value)} className={IC}>
                                            <option value="auto">Auto-Detect</option>
                                            <option value="en-US">English (US)</option>
                                            <option value="es-MX">Spanish (MX)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LC}>English Voice</label>
                                        <input type="text" value={selected.voice_en || ''} onChange={(e) => handleChange('voice_en', e.target.value)} className={IC} />
                                    </div>
                                    <div>
                                        <label className={LC}>Spanish Voice</label>
                                        <input type="text" value={selected.voice_es || ''} onChange={(e) => handleChange('voice_es', e.target.value)} className={IC} />
                                    </div>
                                </div>
                            </div>

                            {/* Calendar Integrations */}
                            <div className="clinical-panel p-6 space-y-4">
                                <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4 flex items-center gap-2"><CalendarDays size={14} /> Calendar Integrations</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={LC}>Timezone</label>
                                        <select value={selected.timezone || 'America/Merida'} onChange={(e) => handleChange('timezone', e.target.value)} className={IC}>
                                            <option value="America/Merida">America/Merida (CST)</option>
                                            <option value="America/Mexico_City">America/Mexico_City</option>
                                            <option value="America/New_York">America/New_York (EST)</option>
                                            <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                                            <option value="America/Chicago">America/Chicago (CST)</option>
                                            <option value="America/Bogota">America/Bogota (COT)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LC}>Calendar ID / Email</label>
                                        <input type="text" value={selected.integrations?.calendar_id || ''} onChange={(e) => { setSelected(prev => ({ ...prev, integrations: { ...prev.integrations, calendar_id: e.target.value } })); }} placeholder="e.g. clinic@gmail.com" className={IC} />
                                    </div>
                                </div>
                                <div>
                                    <label className={LC}>Booking API Key (Cal.com)</label>
                                    <div className="relative">
                                        <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="password" value={selected.integrations?.calendar_api_key || ''} onChange={(e) => { setSelected(prev => ({ ...prev, integrations: { ...prev.integrations, calendar_api_key: e.target.value } })); }} placeholder="Enter new key to replace" className={IC + " pl-9 font-mono"} />
                                    </div>
                                    <p className="text-[10px] text-mercury/30 mt-1">
                                        {selected.integrations?.has_calendar_key ? '✅ Key configured (encrypted) — enter a new value to replace.' : 'Not configured.'}
                                    </p>
                                </div>
                                <div>
                                    <label className={LC}>Event Type ID (Cal.com)</label>
                                    <div className="relative">
                                        <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                                        <input type="text" value={selected.integrations?.event_type_id || ''} onChange={(e) => { setSelected(prev => ({ ...prev, integrations: { ...prev.integrations, event_type_id: e.target.value } })); }} placeholder="e.g. 123456" className={IC + " pl-9 font-mono"} />
                                    </div>
                                </div>
                            </div>

                            <div className="clinical-panel p-6 flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-3 h-3 rounded-full ${selected.active ? 'bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.4)]' : 'bg-red-400'}`} />
                                        <span className="text-sm font-medium">{selected.active ? 'Active' : 'Inactive'}</span>
                                    </div>
                                    <div className="text-xs text-mercury/40 border-l border-mercury/20 pl-4">ID: {selected.id}</div>
                                </div>
                                <button onClick={updateAgent} disabled={saving} className="bg-archytech-violet text-white px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-archytech-violet/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-[0_0_20px_rgba(139,92,246,0.3)]">
                                    {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                                    {saving ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>

                            {/* Call Logs */}
                            <div className="clinical-panel p-6 space-y-4">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold flex items-center gap-2"><MessageSquare size={14} /> Call Logs & Transcripts</h3>
                                    <button onClick={() => fetchLogs(selected.id)} disabled={logsLoading} className="text-xs text-archytech-violet hover:text-archytech-violet/80 underline flex items-center gap-1">
                                        {logsLoading ? <Loader2 size={12} className="animate-spin" /> : <Clock size={12} />} Refresh
                                    </button>
                                </div>
                                {logsLoading && logs.length === 0 ? (
                                    <div className="flex justify-center py-6 text-mercury/40"><Loader2 size={16} className="animate-spin" /></div>
                                ) : logs.length === 0 ? (
                                    <div className="text-center py-8 text-mercury/40 text-sm">No conversations recorded yet.</div>
                                ) : (
                                    <div className="space-y-4 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
                                        {logs.map((log) => (
                                            <div key={log.id} className="bg-white/5 border border-white/5 p-4 rounded-xl space-y-3">
                                                <div className="flex items-center justify-between text-xs text-mercury/40 mb-1 border-b border-white/5 pb-2">
                                                    <span>{new Date(log.timestamp).toLocaleString()}</span>
                                                    <span className="uppercase tracking-widest text-[9px] bg-white/5 px-2 py-0.5 rounded-full">{log.channel}</span>
                                                </div>
                                                {log.caller_text && <div className="flex flex-col items-end"><span className="text-[10px] uppercase text-mercury/40 mb-1">User</span><span className="text-sm bg-archytech-violet/20 text-archytech-violet px-3 py-2 rounded-xl rounded-tr-sm max-w-[85%]">{log.caller_text}</span></div>}
                                                {log.agent_text && <div className="flex flex-col items-start mt-2"><span className="text-[10px] uppercase text-mercury/40 mb-1">Agent</span><span className="text-sm bg-white/10 text-mercury px-3 py-2 rounded-xl rounded-tl-sm max-w-[85%]">{log.agent_text}</span></div>}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}

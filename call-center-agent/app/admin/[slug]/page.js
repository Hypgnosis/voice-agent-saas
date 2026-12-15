'use client';
import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Loader2, AlertTriangle, CheckCircle2, X, MessageSquare, Clock, CalendarDays, KeyRound, Hash, Lock, ShieldAlert, ArrowLeft, LogOut } from 'lucide-react';
import { auth } from '@/lib/firebase/client';
import { onAuthStateChanged, signOut } from 'firebase/auth';

// ═══════════════════════════════════════════════════════════════════════════
// CLIENT DASHBOARD — Firebase Auth Protected
// ═══════════════════════════════════════════════════════════════════════════
// Replaces the deprecated sessionStorage slug+token pattern.
// Uses Firebase onAuthStateChanged for persistent auth state, and
// passes Firebase ID Token on every API call.
// ═══════════════════════════════════════════════════════════════════════════
const IC = "w-full bg-obsidian border border-border-clinical rounded-lg px-3 py-2.5 text-sm text-mercury focus:border-archytech-violet/50 focus:outline-none transition-colors placeholder:text-mercury/20";
const LC = "block text-xs text-mercury/50 mb-1.5 font-medium uppercase tracking-wider";

export default function ClientDashboard({ params }) {
    const { slug } = use(params);
    const [business, setBusiness] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState(null);
    const [accessDenied, setAccessDenied] = useState(false);
    const [logs, setLogs] = useState([]);
    const [logsLoading, setLogsLoading] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);

    const showToast = useCallback((message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    }, []);

    // Firebase Auth state listener — replaces sessionStorage check
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                setAccessDenied(true);
                setLoading(false);
                return;
            }
            setCurrentUser(user);
            const idToken = await user.getIdToken();
            fetchBusiness(idToken);
        });
        return () => unsubscribe();
    }, [slug]);

    /**
     * Returns a fresh Firebase ID Token for API calls.
     * Automatically refreshes expired tokens.
     */
    const getToken = async () => {
        if (!currentUser) throw new Error('Not authenticated');
        return await currentUser.getIdToken(true); // Force refresh
    };

    const fetchBusiness = async (token) => {
        setLoading(true);
        try {
            const res = await fetch(`/api/portal/${slug}`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (res.status === 403 || res.status === 401) {
                setAccessDenied(true);
                setLoading(false);
                return;
            }
            const data = await res.json();
            if (res.ok) {
                setBusiness(data);
                fetchLogs(data.id, token);
            }
        } catch (e) {
            showToast('Failed to load dashboard', 'error');
        }
        setLoading(false);
    };

    const fetchLogs = async (bizId, token) => {
        setLogsLoading(true);
        try {
            const t = token || await getToken();
            const res = await fetch(`/api/businesses/${bizId}/logs`, {
                headers: { 'Authorization': `Bearer ${t}` },
            });
            const data = await res.json();
            setLogs(Array.isArray(data) ? data : []);
        } catch {
            setLogs([]);
        }
        setLogsLoading(false);
    };

    const handleChange = useCallback((field, value) => {
        setBusiness(prev => ({ ...prev, [field]: value }));
    }, []);

    const handleIntegrationChange = useCallback((field, value) => {
        setBusiness(prev => ({
            ...prev,
            integrations: { ...prev.integrations, [field]: value }
        }));
    }, []);

    const saveChanges = async () => {
        setSaving(true);
        try {
            const token = await getToken();
            const res = await fetch(`/api/portal/${slug}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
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
                showToast('Configuration saved successfully!');
            } else {
                const data = await res.json();
                showToast(data.error || 'Save failed', 'error');
            }
        } catch {
            showToast('Network error', 'error');
        }
        setSaving(false);
    };

    const handleSignOut = async () => {
        await signOut(auth);
        window.location.href = '/portal';
    };

    // ── Access Denied ──────────────────────────────────────────────────────
    if (accessDenied) {
        return (
            <main className="min-h-screen bg-obsidian text-mercury font-sans flex items-center justify-center">
                <div className="text-center space-y-6">
                    <div className="inline-flex items-center justify-center p-4 bg-red-500/10 rounded-2xl border border-red-500/20">
                        <ShieldAlert size={40} strokeWidth={1.5} className="text-red-400" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
                        <p className="text-sm text-mercury/40 max-w-md">Your session has expired or you do not have access to this resource.</p>
                    </div>
                    <Link href="/portal" className="inline-flex items-center gap-2 bg-archytech-violet/10 text-archytech-violet px-6 py-3 rounded-xl text-sm font-semibold border border-archytech-violet/20 hover:bg-archytech-violet/20 transition-colors">
                        <Lock size={16} /> Return to Portal Login
                    </Link>
                </div>
            </main>
        );
    }

    // ── Loading ────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <main className="min-h-screen bg-obsidian text-mercury font-sans flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-archytech-violet" />
            </main>
        );
    }

    // ── Main Dashboard ────────────────────────────────────────────────────
    return (
        <main className="min-h-screen bg-obsidian text-mercury font-sans">
            {/* Toast */}
            {toast && (
                <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl border text-sm font-medium animate-[fadeIn_0.3s_ease] ${
                    toast.type === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-300' : 'bg-green-500/10 border-green-500/30 text-green-300'
                }`}>
                    {toast.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                    {toast.message}
                    <button onClick={() => setToast(null)} className="ml-2 opacity-50 hover:opacity-100"><X size={14} /></button>
                </div>
            )}

            {/* Header */}
            <header className="border-b border-border-clinical px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link href="/portal" className="back-btn !p-2">
                        <ArrowLeft size={18} />
                    </Link>
                    <div className="flex items-center gap-3">
                        <Image
                            src="/sovereign-agent-logo.png"
                            alt="Sovereign Agent"
                            width={32}
                            height={32}
                            className="drop-shadow-[0_0_10px_rgba(139,92,246,0.3)]"
                        />
                        <div>
                            <h1 className="text-base font-bold tracking-tight">{business?.name || 'Agent Dashboard'}</h1>
                            <span className="text-[10px] text-mercury/50 uppercase tracking-[0.2em]">Client Configuration Panel</span>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <Link
                        href={`/admin/${slug}/website`}
                        className="text-xs text-archytech-violet bg-archytech-violet/10 border border-archytech-violet/20 hover:bg-archytech-violet/20 px-3 py-1.5 rounded-lg"
                    >
                        Website builder
                    </Link>
                    <button
                        onClick={handleSignOut}
                        className="text-xs text-mercury/40 hover:text-red-400 transition-colors flex items-center gap-1.5"
                    >
                        <LogOut size={12} /> Sign Out
                    </button>
                </div>
            </header>

            <div className="max-w-3xl mx-auto p-8 space-y-8">
                {/* Agent Info (read-only) */}
                <div className="clinical-panel p-6">
                    <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4">Agent Identity</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <p className="text-[10px] text-mercury/40 uppercase tracking-wider mb-1">Agent Name</p>
                            <p className="text-sm font-semibold">{business?.name}</p>
                        </div>
                        <div>
                            <p className="text-[10px] text-mercury/40 uppercase tracking-wider mb-1">Agent Slug</p>
                            <p className="text-sm font-mono text-archytech-violet">/{business?.slug}</p>
                        </div>
                    </div>
                </div>

                {/* Editable: Description & Greeting */}
                <div className="clinical-panel p-6 space-y-4">
                    <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-2">Personality</h3>
                    <div>
                        <label className={LC}>Business Description</label>
                        <textarea rows={3} value={business?.description || ''} onChange={(e) => handleChange('description', e.target.value)} className={IC + " resize-none"} />
                    </div>
                    <div>
                        <label className={LC}>Greeting Message</label>
                        <textarea rows={2} value={business?.greeting || ''} onChange={(e) => handleChange('greeting', e.target.value)} className={IC + " resize-none"} />
                    </div>
                </div>

                {/* Editable: Knowledge Base */}
                <div className="clinical-panel p-6">
                    <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4">Knowledge Base</h3>
                    <p className="text-xs text-mercury/40 mb-3">This is the brain of your agent. Paste all information: services, prices, hours, FAQs, scripts.</p>
                    <textarea rows={14} value={business?.knowledge_base || ''} onChange={(e) => handleChange('knowledge_base', e.target.value)} className={IC + " resize-none font-mono text-xs"} />
                </div>

                {/* WhatsApp Integration */}
                <div className="clinical-panel p-6 space-y-4">
                    <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4">WhatsApp Integration</h3>
                    <div>
                        <p className="text-[10px] text-mercury/40 uppercase tracking-wider mb-1">Meta Phone Number ID</p>
                        <p className="text-sm font-mono text-mercury/70">{business?.whatsapp_number_id || 'Not linked yet — contact your administrator.'}</p>
                    </div>
                    <div>
                        <label className={LC}>WhatsApp Access Token (your own)</label>
                        <div className="relative">
                            <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                            <input type="password" value={business?.integrations?.whatsapp_access_token || ''} onChange={(e) => handleIntegrationChange('whatsapp_access_token', e.target.value)} placeholder={business?.integrations?.whatsapp_access_token_masked || 'EAAG...'} className={IC + " pl-9 font-mono"} />
                        </div>
                        <p className="text-[10px] text-mercury/30 mt-1">
                            {business?.integrations?.whatsapp_access_token_masked
                                ? `Current token: ${business.integrations.whatsapp_access_token_masked} — enter a new value to replace.`
                                : 'Not configured — messages currently send under the platform default. Enter your own Meta access token to bill/rate-limit under your own account.'}
                        </p>
                    </div>
                </div>

                {/* AI Credentials */}
                <div className="clinical-panel p-6 space-y-4">
                    <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4">AI Credentials</h3>
                    <div>
                        <label className={LC}>Gemini API Key (your own)</label>
                        <div className="relative">
                            <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                            <input type="password" value={business?.integrations?.gemini_api_key || ''} onChange={(e) => handleIntegrationChange('gemini_api_key', e.target.value)} placeholder={business?.integrations?.gemini_api_key_masked || 'AIzaSy...'} className={IC + " pl-9 font-mono"} />
                        </div>
                        <p className="text-[10px] text-mercury/30 mt-1">
                            {business?.integrations?.gemini_api_key_masked
                                ? `Current key: ${business.integrations.gemini_api_key_masked} — enter a new value to replace.`
                                : 'Not configured — inference currently runs under the platform default. Enter your own Gemini API key to bill/rate-limit under your own account.'}
                        </p>
                    </div>
                </div>

                {/* Calendar Integrations */}
                <div className="clinical-panel p-6 space-y-4">
                    <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold mb-4 flex items-center gap-2">
                        <CalendarDays size={14} /> Calendar Integrations
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className={LC}>Timezone</label>
                            <select value={business?.timezone || 'America/Merida'} onChange={(e) => handleChange('timezone', e.target.value)} className={IC}>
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
                            <input type="text" value={business?.integrations?.calendar_id || ''} onChange={(e) => handleIntegrationChange('calendar_id', e.target.value)} placeholder="e.g. clinic@gmail.com" className={IC} />
                        </div>
                    </div>
                    <div>
                        <label className={LC}>Booking API Key (Cal.com)</label>
                        <div className="relative">
                            <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                            <input type="password" value={business?.integrations?.calendar_api_key || ''} onChange={(e) => handleIntegrationChange('calendar_api_key', e.target.value)} placeholder={business?.integrations?.calendar_api_key_masked || 'cal_live_xxxxxx'} className={IC + " pl-9 font-mono"} />
                        </div>
                        <p className="text-[10px] text-mercury/30 mt-1">
                            {business?.integrations?.calendar_api_key_masked
                                ? `Current key: ${business.integrations.calendar_api_key_masked} — enter a new value to replace.`
                                : 'Not configured. Enter your Cal.com API key.'}
                        </p>
                    </div>
                    <div>
                        <label className={LC}>Event Type ID (Cal.com)</label>
                        <div className="relative">
                            <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mercury/30" />
                            <input type="text" value={business?.integrations?.event_type_id || ''} onChange={(e) => handleIntegrationChange('event_type_id', e.target.value)} placeholder="e.g. 123456" className={IC + " pl-9 font-mono"} />
                        </div>
                        <p className="text-[10px] text-mercury/30 mt-1">Required for bookings. Find it in Cal.com → Event Types → ID.</p>
                    </div>
                </div>

                {/* Save Button */}
                <div className="clinical-panel p-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${business?.active ? 'bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.4)]' : 'bg-red-400'}`} />
                        <span className="text-sm font-medium">{business?.active ? 'Agent Active' : 'Agent Inactive'}</span>
                    </div>
                    <button
                        onClick={saveChanges}
                        disabled={saving}
                        className="bg-archytech-violet text-white px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-archytech-violet/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-[0_0_20px_rgba(139,92,246,0.3)]"
                    >
                        {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                        {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>

                {/* Call Logs */}
                <div className="clinical-panel p-6 space-y-4">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xs uppercase tracking-widest text-mercury/50 font-semibold flex items-center gap-2"><MessageSquare size={14} /> Conversation History</h3>
                        {business && (
                            <button onClick={() => fetchLogs(business.id)} disabled={logsLoading} className="text-xs text-archytech-violet hover:text-archytech-violet/80 underline flex items-center gap-1">
                                {logsLoading ? <Loader2 size={12} className="animate-spin" /> : <Clock size={12} />} Refresh
                            </button>
                        )}
                    </div>
                    {logsLoading && logs.length === 0 ? (
                        <div className="flex justify-center py-6 text-mercury/40"><Loader2 size={16} className="animate-spin" /></div>
                    ) : logs.length === 0 ? (
                        <div className="text-center py-8 text-mercury/40 text-sm">No conversations recorded yet.</div>
                    ) : (
                        <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                            {logs.map((log) => (
                                <div key={log.id} className="bg-white/5 border border-white/5 p-4 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between text-xs text-mercury/40 mb-1 border-b border-white/5 pb-2">
                                        <span>{new Date(log.timestamp).toLocaleString()}</span>
                                        <span className="uppercase tracking-widest text-[9px] bg-white/5 px-2 py-0.5 rounded-full">{log.channel}</span>
                                        {log.escalated && <span className="uppercase tracking-widest text-[9px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-semibold">Needs Follow-up</span>}
                                    </div>
                                    {log.caller_text && <div className="flex flex-col items-end"><span className="text-[10px] uppercase text-mercury/40 mb-1">User</span><span className="text-sm bg-archytech-violet/20 text-archytech-violet px-3 py-2 rounded-xl rounded-tr-sm max-w-[85%]">{log.caller_text}</span></div>}
                                    {log.agent_text && <div className="flex flex-col items-start mt-2"><span className="text-[10px] uppercase text-mercury/40 mb-1">Agent</span><span className="text-sm bg-white/10 text-mercury px-3 py-2 rounded-xl rounded-tl-sm max-w-[85%]">{log.agent_text}</span></div>}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}

'use client';
import { useState, useEffect, useCallback, useRef, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Sparkles, Globe, ImageIcon, AlertTriangle, CheckCircle2, ExternalLink, Plus, Trash2, RefreshCw, Save, X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';
import { siteVars } from '@/components/sites/ClinicTemplate';
import SiteRenderer from '@/components/sites/SiteRenderer';
import TalkWidget from '@/components/sites/TalkWidget';
import { PALETTES, IMAGE_SLOTS, slotsFor } from '@/lib/sites/schema';

// ═══════════════════════════════════════════════════════════════════════════
// WEBSITE BUILDER — generate, edit and publish the business's talking site
// ═══════════════════════════════════════════════════════════════════════════
const IC = "w-full bg-obsidian border border-border-clinical rounded-lg px-3 py-2 text-sm text-mercury focus:border-archytech-violet/50 focus:outline-none placeholder:text-mercury/20";
const LC = "block text-[11px] text-mercury/50 mb-1 font-medium uppercase tracking-wider";
const CARD = "rounded-xl border border-border-clinical bg-white/[0.02] p-5";
const H = "text-xs uppercase tracking-widest text-mercury/60 !font-semibold mb-4 flex items-center gap-2";

const LISTS = {
    services: { label: 'Services', fields: [['name', 'Service'], ['description', 'One-line description']], max: 8 },
    highlights: { label: 'Why choose us', fields: [['title', 'Title'], ['body', 'Detail']], max: 4 },
    hours: { label: 'Hours', fields: [['days', 'Days'], ['hours', 'Hours']], max: 8 },
    faqs: { label: 'FAQs', fields: [['q', 'Question'], ['a', 'Answer']], max: 8 },
};

const GROUPS = [
    ['Brand', [['brand_name', 'Business name'], ['tagline', 'Footer tagline']]],
    ['Hero', [['big_word', 'Giant word (Depth style)'], ['hero_kicker', 'Small line above headline'], ['hero_headline', 'Headline'], ['hero_lede', 'Intro', true], ['cta_label', 'Button text']]],
    ['Services', [['services_heading', 'Heading'], ['services_intro', 'Intro', true]], 'services'],
    ['Why choose us', [], 'highlights'],
    ['About', [['about_heading', 'Heading'], ['about_body', 'Text', true]]],
    ['Visit', [['visit_heading', 'Heading'], ['address', 'Address'], ['phone', 'Phone'], ['email', 'Email']], 'hours'],
    ['FAQs', [], 'faqs'],
    ['Closing', [['cta_heading', 'Heading'], ['cta_body', 'Text', true]]],
    ['Voice assistant', [['agent_name', 'Assistant name'], ['agent_nudge', 'Bubble message']]],
];

function Field({ label, value, onChange, multiline }) {
    return (
        <label className="block">
            <span className={LC}>{label}</span>
            {multiline
                ? <textarea rows={3} className={IC + ' resize-y'} value={value || ''} onChange={(e) => onChange(e.target.value)} />
                : <input className={IC} value={value || ''} onChange={(e) => onChange(e.target.value)} />}
        </label>
    );
}

export default function WebsiteBuilder({ params }) {
    const { slug } = use(params);
    const [business, setBusiness] = useState(null);
    const [site, setSite] = useState(null);
    const [loading, setLoading] = useState(true);
    const [denied, setDenied] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [busy, setBusy] = useState('');
    const [toast, setToast] = useState(null);
    const [sourceUrl, setSourceUrl] = useState('');
    const [notes, setNotes] = useState('');
    const [steps, setSteps] = useState([]);
    const [photoState, setPhotoState] = useState({});
    const [attest, setAttest] = useState(false);
    const [openGroup, setOpenGroup] = useState('Hero');
    const [imageProvider, setImageProvider] = useState('flow');
    const [renderer, setRenderer] = useState(null);
    const toastTimer = useRef(null);

    const showToast = useCallback((message, type = 'success') => {
        setToast({ message, type });
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 5000);
    }, []);

    const api = useCallback(async (path, opts = {}) => {
        const token = await auth.currentUser.getIdToken();
        const res = await fetch(path, {
            ...opts,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(opts.headers || {}) },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
        return data;
    }, []);

    useEffect(() => {
        return onAuthStateChanged(auth, async (u) => {
            if (!u) { setDenied(true); setLoading(false); return; }
            try {
                const biz = await api(`/api/portal/${slug}`);
                const data = await api(`/api/businesses/${biz.id}/site`);
                setBusiness({ ...data.business });
                setSite(data.site);
                setSourceUrl(data.site.source_url || '');
                setImageProvider(data.image_provider || 'flow');
                setRenderer(data.renderer || null);
            } catch (e) {
                if (e.status === 401 || e.status === 403) setDenied(true);
                else showToast(e.message, 'error');
            }
            setLoading(false);
        });
    }, [slug, api, showToast]);

    const setContent = (key, value) => {
        setSite((s) => ({ ...s, content: { ...s.content, [key]: value } }));
        setDirty(true);
    };
    const setListItem = (list, i, field, value) => {
        setSite((s) => {
            const arr = [...(s.content[list] || [])];
            arr[i] = { ...arr[i], [field]: value };
            return { ...s, content: { ...s.content, [list]: arr } };
        });
        setDirty(true);
    };
    const addListItem = (list) => {
        setSite((s) => {
            const empty = Object.fromEntries(LISTS[list].fields.map(([f]) => [f, '']));
            return { ...s, content: { ...s.content, [list]: [...(s.content[list] || []), empty] } };
        });
        setDirty(true);
    };
    const removeListItem = (list, i) => {
        setSite((s) => ({ ...s, content: { ...s.content, [list]: s.content[list].filter((_, j) => j !== i) } }));
        setDirty(true);
    };

    const save = async (extra = {}) => {
        const data = await api(`/api/businesses/${business.id}/site`, {
            method: 'PUT',
            body: JSON.stringify({ content: site.content, palette: site.palette, lang: site.lang, template: site.template, image_prompts: site.image_prompts, ...extra }),
        });
        setSite(data.site);
        setDirty(false);
        return data.site;
    };

    const onSave = async () => {
        setBusy('save');
        try { await save(); showToast('Saved'); } catch (e) { showToast(e.message, 'error'); }
        setBusy('');
    };

    const onPublish = async (published) => {
        setBusy('publish');
        try {
            await save({ published, attest: published ? attest : undefined });
            showToast(published ? 'Your site is live' : 'Site taken offline');
        } catch (e) { showToast(e.message, 'error'); }
        setBusy('');
    };

    const makePhoto = async (slot, prompt) => {
        setPhotoState((s) => ({ ...s, [slot]: 'working' }));
        try {
            const data = await api(`/api/businesses/${business.id}/site/image`, { method: 'POST', body: JSON.stringify({ slot, prompt }) });
            if (data.queued) {
                // Rendered later by the Google Flow worker; the poller below picks it up.
                setSite((s) => ({ ...s, image_jobs: { ...(s.image_jobs || {}), [slot]: { id: data.job_id, status: 'queued', error: '' } } }));
            } else {
                setSite((s) => ({ ...s, images: { ...(s.images || {}), [slot]: data.url } }));
            }
            setPhotoState((s) => ({ ...s, [slot]: '' }));
            return true;
        } catch (e) {
            setPhotoState((s) => ({ ...s, [slot]: 'error' }));
            showToast(`${IMAGE_SLOTS[slot].label} photo: ${e.message}`, 'error');
            return false;
        }
    };

    // While Flow renders are pending, refresh photos and job states every 8 s.
    // Only images/image_jobs are merged, so unsaved text edits are kept.
    const pendingRenders = Object.values(site?.image_jobs || {}).some((j) => j?.status === 'queued' || j?.status === 'working');
    useEffect(() => {
        if (!pendingRenders || !business?.id) return undefined;
        const timer = setInterval(async () => {
            try {
                const data = await api(`/api/businesses/${business.id}/site`);
                setSite((s) => ({ ...s, images: data.site.images || {}, image_jobs: data.site.image_jobs || {} }));
                setRenderer(data.renderer || null);
            } catch { /* try again next tick */ }
        }, 8000);
        return () => clearInterval(timer);
    }, [pendingRenders, business?.id, api]);

    const onGenerate = async () => {
        if (dirty && !window.confirm('Generating replaces the text you edited. Continue?')) return;
        setBusy('generate');
        setSteps([{ id: 'read', label: sourceUrl ? 'Reading the business website' : 'Reading the agent profile', state: 'working' }]);
        try {
            const data = await api(`/api/businesses/${business.id}/site/generate`, {
                method: 'POST',
                body: JSON.stringify({ source_url: sourceUrl, notes, lang: site.lang, template: site.template }),
            });
            setSite(data.site);
            setDirty(false);
            const pages = data.pages_read?.length ? ` (${data.pages_read.length} page${data.pages_read.length > 1 ? 's' : ''})` : '';
            setSteps([
                { id: 'read', label: `Read the business${pages} and wrote the site`, state: 'done' },
                ...(data.knowledge_base_filled ? [{ id: 'kb', label: "Filled the voice agent's empty knowledge base with the same facts", state: 'done' }] : []),
                { id: 'photos', label: imageProvider === 'flow' ? 'Sending photos to Google Flow (Nano Banana 3)' : 'Creating photos with Nano Banana 3', state: 'working' },
            ]);
            const results = await Promise.all(data.image_slots.map((slot) => makePhoto(slot, data.site.image_prompts?.[slot])));
            const ok = results.filter(Boolean).length;
            const label = imageProvider === 'flow'
                ? `Sent ${ok} of ${results.length} photos to Google Flow. They appear here as they finish.`
                : `Created ${ok} of ${results.length} photos`;
            setSteps((s) => s.map((x) => (x.id === 'photos' ? { ...x, label, state: ok === results.length ? 'done' : 'error' } : x)));
        } catch (e) {
            setSteps((s) => s.map((x) => (x.state === 'working' ? { ...x, state: 'error' } : x)));
            showToast(e.message, 'error');
        }
        setBusy('');
    };

    if (loading) {
        return <main className="min-h-screen bg-obsidian text-mercury flex items-center justify-center"><Loader2 className="animate-spin text-archytech-violet" /></main>;
    }
    if (denied || !site) {
        return (
            <main className="min-h-screen bg-obsidian text-mercury flex flex-col items-center justify-center gap-4 p-6 text-center">
                <p className="text-sm text-mercury/60">You need to sign in with an account that manages this business.</p>
                <Link href="/portal" className="text-archytech-violet text-sm">Go to sign in</Link>
            </main>
        );
    }

    const c = site.content || {};
    const hasContent = Boolean(c.hero_headline);
    const liveUrl = `/s/${business.slug}`;

    return (
        <main className="min-h-screen bg-obsidian text-mercury font-sans">
            <header className="sticky top-0 z-30 bg-obsidian/90 backdrop-blur border-b border-border-clinical px-5 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                    <Link href={`/admin/${slug}`} className="p-2 rounded-lg hover:bg-white/5" aria-label="Back to agent settings"><ArrowLeft size={18} /></Link>
                    <div className="min-w-0">
                        <h1 className="text-base !font-bold truncate">{business.name} · Website</h1>
                        <p className="text-[11px] text-mercury/50 flex items-center gap-1.5">
                            <span className={`w-1.5 h-1.5 rounded-full ${site.published ? 'bg-green-400' : 'bg-amber-400'}`} />
                            {site.published ? 'Published' : 'Draft, not public'}{dirty ? ' · unsaved changes' : ''}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {site.published && (
                        <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="hidden sm:inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-border-clinical hover:bg-white/5">
                            <ExternalLink size={14} /> View live
                        </a>
                    )}
                    <button onClick={onSave} disabled={!dirty || !!busy} className="inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-archytech-violet/15 text-archytech-violet border border-archytech-violet/30 disabled:opacity-40">
                        {busy === 'save' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
                    </button>
                </div>
            </header>

            <div className="grid lg:grid-cols-[440px_1fr]">
                {/* ── Controls ───────────────────────────────────────── */}
                <aside className="p-5 space-y-5 lg:h-[calc(100vh-61px)] lg:overflow-y-auto border-r border-border-clinical">
                    <section className={CARD}>
                        <h2 className={H}><Sparkles size={14} /> Build from the business</h2>
                        <div className="space-y-3">
                            <label className="block">
                                <span className={LC}>Business website (optional)</span>
                                <input className={IC} placeholder="example.com" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
                            </label>
                            <label className="block">
                                <span className={LC}>Notes for the writer (optional)</span>
                                <textarea rows={2} className={IC + ' resize-y'} placeholder="e.g. Focus on teeth whitening. Main goal: book consultations." value={notes} onChange={(e) => setNotes(e.target.value)} />
                            </label>
                            <div className="flex gap-3 items-end">
                                <label className="block flex-1">
                                    <span className={LC}>Site language</span>
                                    <select className={IC} value={site.lang} onChange={(e) => { setSite((s) => ({ ...s, lang: e.target.value })); setDirty(true); }}>
                                        <option value="en">English</option>
                                        <option value="es">Español</option>
                                    </select>
                                </label>
                                <button onClick={onGenerate} disabled={!!busy} className="flex-1 inline-flex items-center justify-center gap-2 text-sm !font-semibold px-4 py-2.5 rounded-lg bg-archytech-violet text-white disabled:opacity-50">
                                    {busy === 'generate' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                                    {hasContent ? 'Regenerate' : 'Generate site'}
                                </button>
                            </div>
                            <p className="text-[11px] text-mercury/40">Uses only facts from the website and this agent&apos;s profile. Missing facts stay empty instead of being made up.</p>
                        </div>
                        {steps.length > 0 && (
                            <ul className="mt-4 space-y-2">
                                {steps.map((s) => (
                                    <li key={s.id} className="flex items-start gap-2 text-xs text-mercury/80">
                                        {s.state === 'working' && <Loader2 size={14} className="animate-spin text-archytech-violet shrink-0 mt-px" />}
                                        {s.state === 'done' && <CheckCircle2 size={14} className="text-green-400 shrink-0 mt-px" />}
                                        {s.state === 'error' && <AlertTriangle size={14} className="text-red-400 shrink-0 mt-px" />}
                                        {s.label}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    {site.warnings?.length > 0 && (
                        <section className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4">
                            <h2 className="text-xs uppercase tracking-widest text-amber-300 !font-semibold mb-2 flex items-center gap-2"><AlertTriangle size={14} /> Check these</h2>
                            <ul className="list-disc pl-5 space-y-1 text-xs text-amber-100/80">
                                {site.warnings.map((w, i) => <li key={i}>{w}</li>)}
                            </ul>
                        </section>
                    )}

                    <section className={CARD}>
                        <h2 className={H}><ImageIcon size={14} /> Photos · Nano Banana 3{imageProvider === 'flow' ? ' via Google Flow' : ''}</h2>
                        {imageProvider === 'flow' && (
                            <p className={`mb-4 text-[11px] rounded-md px-3 py-2 border ${renderer?.flow_ready ? 'border-green-400/30 text-green-200/80 bg-green-400/5' : 'border-amber-400/30 text-amber-100/80 bg-amber-400/5'}`}>
                                {renderer?.flow_ready
                                    ? 'Google Flow renderer is online.'
                                    : renderer?.online
                                        ? `Flow renderer is running but not ready: ${renderer.why || 'check the Flow window'}. Photos wait in the queue.`
                                        : 'Google Flow renderer is offline. Photos wait in the queue until it runs on the studio computer.'}
                            </p>
                        )}
                        <div className="space-y-4">
                            {slotsFor(site.template).map((slot) => [slot, IMAGE_SLOTS[slot]]).map(([slot, def]) => {
                                const job = site.image_jobs?.[slot];
                                const rendering = photoState[slot] === 'working' || job?.status === 'queued' || job?.status === 'working';
                                return (
                                <div key={slot} className="flex gap-3">
                                    <div className="w-24 h-16 shrink-0 rounded-md overflow-hidden bg-white/5 border border-border-clinical flex items-center justify-center">
                                        {rendering
                                            ? <Loader2 size={16} className="animate-spin text-archytech-violet" />
                                            // eslint-disable-next-line @next/next/no-img-element
                                            : site.images?.[slot] ? <img src={site.images[slot]} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={16} className="text-mercury/20" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className={LC + ' !mb-0'}>{def.label} · {def.cutout ? 'cut-out' : def.aspect}</span>
                                            <button
                                                onClick={() => makePhoto(slot, site.image_prompts?.[slot])}
                                                disabled={rendering || !site.image_prompts?.[slot]}
                                                className="text-[11px] inline-flex items-center gap-1 text-archytech-violet disabled:opacity-40"
                                            >
                                                <RefreshCw size={12} /> {site.images?.[slot] ? 'Redo' : 'Create'}
                                            </button>
                                        </div>
                                        <textarea
                                            rows={2}
                                            className={IC + ' text-xs resize-y'}
                                            placeholder="Describe the photo"
                                            value={site.image_prompts?.[slot] || ''}
                                            onChange={(e) => { setSite((s) => ({ ...s, image_prompts: { ...(s.image_prompts || {}), [slot]: e.target.value } })); setDirty(true); }}
                                        />
                                        {job?.status === 'queued' && <p className="mt-1 text-[11px] text-mercury/50">Waiting in the Google Flow queue…</p>}
                                        {job?.status === 'working' && <p className="mt-1 text-[11px] text-archytech-violet">Rendering in Google Flow…</p>}
                                        {job?.status === 'failed' && <p className="mt-1 text-[11px] text-red-300">Render failed: {job.error || 'unknown error'}. Press Redo to try again.</p>}
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                    </section>

                    <section className={CARD}>
                        <h2 className={H}>Style</h2>
                        <div className="grid grid-cols-2 gap-2 mb-5">
                            {[['depth', 'Depth', 'Layered 3D-look hero that moves as you scroll'], ['clinic', 'Classic', 'Clean one-page layout with a photo hero']].map(([id, name, desc]) => (
                                <button
                                    key={id}
                                    onClick={() => { setSite((s) => ({ ...s, template: id })); setDirty(true); }}
                                    className={`text-left rounded-lg border p-3 ${site.template === id ? 'border-archytech-violet bg-archytech-violet/10' : 'border-border-clinical hover:bg-white/5'}`}
                                >
                                    <span className="block text-sm !font-semibold">{name}</span>
                                    <span className="block text-[11px] text-mercury/50 mt-0.5">{desc}</span>
                                </button>
                            ))}
                        </div>
                        <h2 className={H}>Colors</h2>
                        <div className="flex flex-wrap gap-2">
                            {Object.entries(PALETTES).map(([name, p]) => (
                                <button
                                    key={name}
                                    onClick={() => { setSite((s) => ({ ...s, palette: name })); setDirty(true); }}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs capitalize ${site.palette === name ? 'border-archytech-violet text-mercury' : 'border-border-clinical text-mercury/60'}`}
                                >
                                    <span className="w-3.5 h-3.5 rounded-full" style={{ background: p.accent }} /> {name}
                                </button>
                            ))}
                        </div>
                    </section>

                    <section className={CARD}>
                        <h2 className={H}>Text</h2>
                        <div className="space-y-2">
                            {GROUPS.map(([title, fields, list]) => (
                                <div key={title} className="border border-border-clinical rounded-lg">
                                    <button onClick={() => setOpenGroup(openGroup === title ? '' : title)} className="w-full flex justify-between items-center px-3 py-2.5 text-sm text-left">
                                        {title}<span className="text-mercury/40">{openGroup === title ? '−' : '+'}</span>
                                    </button>
                                    {openGroup === title && (
                                        <div className="px-3 pb-3 space-y-3">
                                            {fields.map(([key, label, multi]) => (
                                                <Field key={key} label={label} value={c[key]} multiline={multi} onChange={(v) => setContent(key, v)} />
                                            ))}
                                            {list && (
                                                <div className="space-y-2">
                                                    <span className={LC}>{LISTS[list].label}</span>
                                                    {(c[list] || []).map((item, i) => (
                                                        <div key={i} className="flex gap-2 items-start">
                                                            <div className="flex-1 space-y-1.5">
                                                                {LISTS[list].fields.map(([f, ph]) => (
                                                                    <input key={f} className={IC + ' text-xs'} placeholder={ph} value={item[f] || ''} onChange={(e) => setListItem(list, i, f, e.target.value)} />
                                                                ))}
                                                            </div>
                                                            <button onClick={() => removeListItem(list, i)} className="p-2 text-mercury/40 hover:text-red-400" aria-label="Remove"><Trash2 size={14} /></button>
                                                        </div>
                                                    ))}
                                                    {(c[list] || []).length < LISTS[list].max && (
                                                        <button onClick={() => addListItem(list)} className="text-xs inline-flex items-center gap-1 text-archytech-violet"><Plus size={12} /> Add</button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className={CARD}>
                        <h2 className={H}><Globe size={14} /> Publish</h2>
                        {site.published ? (
                            <div className="space-y-3">
                                <p className="text-xs text-mercury/70">Live at <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="text-archytech-violet underline">{liveUrl}</a></p>
                                <button onClick={() => onPublish(false)} disabled={!!busy} className="text-xs px-3 py-2 rounded-lg border border-border-clinical hover:bg-white/5 inline-flex items-center gap-1.5">
                                    <X size={14} /> Take offline
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <label className="flex items-start gap-2 text-xs text-mercury/70">
                                    <input type="checkbox" className="mt-0.5" checked={attest} onChange={(e) => setAttest(e.target.checked)} />
                                    I represent this business (or have its permission), and I checked that the facts on this page are correct.
                                </label>
                                <button onClick={() => onPublish(true)} disabled={!attest || !hasContent || !!busy} className="w-full inline-flex items-center justify-center gap-2 text-sm !font-semibold px-4 py-2.5 rounded-lg bg-green-500/90 text-white disabled:opacity-40">
                                    {busy === 'publish' ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />} Publish site
                                </button>
                            </div>
                        )}
                    </section>
                </aside>

                {/* ── Preview ─────────────────────────────────────────── */}
                <section className="relative bg-[#1a1a1c] lg:h-[calc(100vh-61px)] p-4">
                    <div className="relative h-[80vh] lg:h-full rounded-xl overflow-hidden border border-border-clinical" style={siteVars(site.palette)}>
                        {hasContent ? (
                            <div className="h-full overflow-y-auto">
                                <SiteRenderer site={site} slug={business.slug} whatsapp={business.whatsapp_display_number || ''} preview />
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-obsidian">
                                <Sparkles className="text-archytech-violet mb-3" />
                                <p className="text-sm text-mercury/60 max-w-sm">Enter the business website and press Generate. The preview appears here, with the voice assistant in the corner.</p>
                            </div>
                        )}
                        {hasContent && (
                            <TalkWidget slug={business.slug} agentName={c.agent_name} businessName={c.brand_name} nudge={c.agent_nudge} lang={site.lang} preview />
                        )}
                    </div>
                </section>
            </div>

            {toast && (
                <div className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg text-sm shadow-xl ${toast.type === 'error' ? 'bg-red-500/90 text-white' : 'bg-green-500/90 text-white'}`}>
                    {toast.message}
                </div>
            )}
        </main>
    );
}

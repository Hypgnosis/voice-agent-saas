'use client';
import { useState, useEffect, useCallback, useRef, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Sparkles, Globe, ImageIcon, AlertTriangle, CheckCircle2, ExternalLink, Plus, Trash2, RefreshCw, Save, X, Palette, Type, Link2 } from 'lucide-react';
import { CrownMark } from '@/components/brand/Brand';
import { GateScreen } from '@/components/app/ui';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';
import { siteVars } from '@/components/sites/ClinicTemplate';
import SiteRenderer from '@/components/sites/SiteRenderer';
import TalkWidget from '@/components/sites/TalkWidget';
import { PALETTES, IMAGE_SLOTS, slotsFor } from '@/lib/sites/schema';
import { CINEMA_TYPE, ALL_CINEMA_FONT_VARS } from '@/components/sites/cinemaFonts';

const TYPEFACE_LABELS = { luxe: 'Luxe serif', editorial: 'Editorial', bold: 'Bold wide', soft: 'Soft serif' };

// ═══════════════════════════════════════════════════════════════════════════
// WEBSITE BUILDER — generate, edit and publish the business's talking site
// ═══════════════════════════════════════════════════════════════════════════
const IC = "field";
const LC = "field-label";
const CARD = "panel p-5";
const H = "mb-4 flex items-center gap-2 text-[0.95rem] font-medium text-ink";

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
            body: JSON.stringify({ content: site.content, palette: site.palette, typeface: site.typeface, lang: site.lang, template: site.template, image_prompts: site.image_prompts, ...extra }),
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

    if (loading) return <GateScreen state="checking" />;
    if (denied || !site) {
        return <GateScreen state="denied" title="Sign in to edit" body="You need to sign in with an account that manages this business." />;
    }

    const c = site.content || {};
    const hasContent = Boolean(c.hero_headline);
    const liveUrl = `/s/${business.slug}`;

    return (
        <main className="min-h-screen bg-canvas text-ink">
            <header className="sticky top-0 z-30 flex h-[61px] items-center justify-between gap-4 border-b border-line bg-canvas/85 px-4 backdrop-blur-xl sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                    <Link href={`/admin/${slug}`} className="btn btn-ghost btn-icon" aria-label="Back to the dashboard"><ArrowLeft size={18} /></Link>
                    <CrownMark size={22} className="hidden sm:block" />
                    <div className="min-w-0 sm:ml-1">
                        <h1 className="truncate text-[0.95rem] font-medium">{business.name} <span className="text-ink-mute">· Website</span></h1>
                        <p className="flex items-center gap-1.5 text-[11px] text-ink-mute">
                            <span className={`dot ${site.published ? 'bg-ok' : 'bg-warn'}`} />
                            {site.published ? 'Published' : 'Draft, not public'}{dirty ? ' · unsaved changes' : ''}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {site.preview_key && (
                        <button
                            type="button"
                            onClick={async () => {
                                const url = `${window.location.origin}/preview/${business.id}?k=${encodeURIComponent(site.preview_key)}`;
                                try { await navigator.clipboard.writeText(url); showToast('Private preview link copied. Anyone with it can see this draft.'); } catch { window.open(url, '_blank', 'noopener'); }
                            }}
                            className="btn btn-ghost btn-sm hidden sm:inline-flex"
                            title="Copy a private link to this draft, to send before publishing"
                        >
                            <Link2 size={14} /> Preview link
                        </button>
                    )}
                    {site.published && (
                        <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm hidden sm:inline-flex">
                            <ExternalLink size={14} /> View live
                        </a>
                    )}
                    <button onClick={onSave} disabled={!dirty || !!busy} className="btn btn-primary btn-sm">
                        {busy === 'save' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
                    </button>
                </div>
            </header>

            <div className="grid lg:grid-cols-[440px_1fr]">
                {/* ── Controls ───────────────────────────────────────── */}
                <aside className="space-y-4 border-r border-line p-4 sm:p-5 lg:h-[calc(100vh-61px)] lg:overflow-y-auto">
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
                                <button onClick={onGenerate} disabled={!!busy} className="btn btn-live flex-1">
                                    {busy === 'generate' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                                    {hasContent ? 'Regenerate' : 'Generate site'}
                                </button>
                            </div>
                            <p className="field-hint">Uses only facts from the website and this agent&apos;s profile. Missing facts stay empty instead of being made up.</p>
                        </div>
                        {steps.length > 0 && (
                            <ul className="mt-4 space-y-2">
                                {steps.map((s) => (
                                    <li key={s.id} className="flex items-start gap-2 text-xs text-ink-soft">
                                        {s.state === 'working' && <Loader2 size={14} className="animate-spin text-violet shrink-0 mt-px" />}
                                        {s.state === 'done' && <CheckCircle2 size={14} className="text-ok shrink-0 mt-px" />}
                                        {s.state === 'error' && <AlertTriangle size={14} className="text-bad shrink-0 mt-px" />}
                                        {s.label}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    {site.warnings?.length > 0 && (
                        <section className="rounded-2xl border border-warn/25 bg-warn/[0.06] p-4">
                            <h2 className="mb-2 flex items-center gap-2 text-sm font-medium text-warn"><AlertTriangle size={14} /> Check these before publishing</h2>
                            <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink-soft">
                                {site.warnings.map((w, i) => <li key={i}>{w}</li>)}
                            </ul>
                        </section>
                    )}

                    <section className={CARD}>
                        <h2 className={H}><ImageIcon size={14} /> Photos · Nano Banana 3{imageProvider === 'flow' ? ' via Google Flow' : ''}</h2>
                        {imageProvider === 'flow' && (
                            <p className={`mb-4 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed ${renderer?.flow_ready ? 'border-ok/25 bg-ok/[0.06] text-ink-soft' : 'border-warn/25 bg-warn/[0.06] text-ink-soft'}`}>
                                <span className={`dot mt-[5px] ${renderer?.flow_ready ? 'bg-ok' : 'bg-warn'}`} />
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
                                    <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-[repeating-conic-gradient(rgba(255,255,255,.04)_0%_25%,transparent_0%_50%)] bg-[length:12px_12px]">
                                        {rendering
                                            ? <Loader2 size={16} className="animate-spin text-violet" />
                                            // eslint-disable-next-line @next/next/no-img-element
                                            : site.images?.[slot] ? <img src={site.images[slot]} alt="" className={`h-full w-full ${def.cutout ? 'object-contain' : 'object-cover'}`} /> : <ImageIcon size={16} className="text-ink-mute/50" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className={LC + ' !mb-0'}>{def.label} · {def.cutout ? 'cut-out' : def.aspect}</span>
                                            <button
                                                onClick={() => makePhoto(slot, site.image_prompts?.[slot])}
                                                disabled={rendering || !site.image_prompts?.[slot]}
                                                className="btn btn-ghost btn-sm -mr-2 h-7 px-2 text-xs"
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
                                        {job?.status === 'queued' && <p className="mt-1 text-[11px] text-ink-mute">Waiting in the Google Flow queue…</p>}
                                        {job?.status === 'working' && <p className="mt-1 text-[11px] text-violet">Rendering in Google Flow…</p>}
                                        {job?.status === 'failed' && <p className="mt-1 text-[11px] text-bad">Render failed: {job.error || 'unknown error'}. Press Redo to try again.</p>}
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                    </section>

                    <section className={CARD}>
                        <h2 className={H}><Palette size={15} className="text-ink-soft" /> Style</h2>
                        <div className="grid grid-cols-2 gap-2 mb-5">
                            {[['cinema', 'Cinematic', 'Full-screen film scenes and giant type'], ['depth', 'Depth', 'Layered 3D-look hero that moves as you scroll'], ['clinic', 'Classic', 'Clean one-page layout with a photo hero']].map(([id, name, desc]) => (
                                <button
                                    key={id}
                                    onClick={() => { setSite((s) => ({ ...s, template: id })); setDirty(true); }}
                                    className={`rounded-xl border p-3 text-left ${site.template === id ? 'border-line-strong bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,.06)]' : 'border-line hover:bg-white/[0.03]'}`}
                                >
                                    <span className="block text-sm font-medium text-ink">{name}</span>
                                    <span className="mt-0.5 block text-[11px] leading-snug text-ink-mute">{desc}</span>
                                </button>
                            ))}
                        </div>
                        {site.template === 'cinema' && (
                            <>
                                <h2 className={`${H} mt-1`}><Type size={15} className="text-ink-soft" /> Typeface</h2>
                                <div className={`mb-5 grid grid-cols-2 gap-2 ${ALL_CINEMA_FONT_VARS}`}>
                                    {Object.entries(CINEMA_TYPE).map(([id, face]) => (
                                        <button
                                            key={id}
                                            onClick={() => { setSite((s) => ({ ...s, typeface: id })); setDirty(true); }}
                                            className={`rounded-xl border p-3 text-left ${(site.typeface || 'luxe') === id ? 'border-line-strong bg-white/[0.07]' : 'border-line hover:bg-white/[0.03]'}`}
                                        >
                                            <span className="block truncate text-2xl leading-none text-ink" style={{ fontFamily: face.family, ...face.big, fontSize: undefined }}>{(site.content?.big_word || 'Aa').slice(0, 8)}</span>
                                            <span className="mt-1.5 block text-[11px] text-ink-mute">{TYPEFACE_LABELS[id]}</span>
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                        <h2 className={`${H} mt-1`}>Colors</h2>
                        <div className="flex flex-wrap gap-2">
                            {Object.entries(PALETTES).map(([name, p]) => (
                                <button
                                    key={name}
                                    onClick={() => { setSite((s) => ({ ...s, palette: name })); setDirty(true); }}
                                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs capitalize ${site.palette === name ? 'border-line-strong bg-white/[0.07] text-ink' : 'border-line text-ink-soft hover:bg-white/[0.03]'}`}
                                >
                                    <span className="h-3.5 w-3.5 rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,.2)]" style={{ background: p.accent }} /> {name}
                                </button>
                            ))}
                        </div>
                    </section>

                    <section className={CARD}>
                        <h2 className={H}><Type size={15} className="text-ink-soft" /> Text</h2>
                        <div className="space-y-2">
                            {GROUPS.map(([title, fields, list]) => (
                                <div key={title} className={`rounded-xl border ${openGroup === title ? 'border-line-strong bg-white/[0.02]' : 'border-line'}`}>
                                    <button onClick={() => setOpenGroup(openGroup === title ? '' : title)} className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm text-ink">
                                        {title}<span className={`text-ink-mute transition-transform ${openGroup === title ? 'rotate-45' : ''}`}>+</span>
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
                                                            <button onClick={() => removeListItem(list, i)} className="btn btn-ghost btn-icon btn-sm text-ink-mute hover:text-bad" aria-label="Remove"><Trash2 size={14} /></button>
                                                        </div>
                                                    ))}
                                                    {(c[list] || []).length < LISTS[list].max && (
                                                        <button onClick={() => addListItem(list)} className="btn btn-ghost btn-sm -ml-2 h-7 px-2 text-xs"><Plus size={12} /> Add</button>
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
                                <p className="flex items-center gap-2 text-sm text-ink-soft"><span className="dot bg-ok" /> Live at <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-ink underline decoration-line-strong underline-offset-4">{liveUrl}</a></p>
                                <button onClick={() => onPublish(false)} disabled={!!busy} className="btn btn-secondary btn-sm">
                                    <X size={14} /> Take offline
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-soft">
                                    <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#9d7dff]" checked={attest} onChange={(e) => setAttest(e.target.checked)} />
                                    I represent this business (or have its permission), and I checked that the facts on this page are correct.
                                </label>
                                <button onClick={() => onPublish(true)} disabled={!attest || !hasContent || !!busy} className="btn btn-primary w-full">
                                    {busy === 'publish' ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />} Publish site
                                </button>
                            </div>
                        )}
                    </section>
                </aside>

                {/* ── Preview ─────────────────────────────────────────── */}
                <section className="relative bg-[radial-gradient(80%_60%_at_50%_0%,rgba(92,60,230,.08),transparent)] p-3 sm:p-5 lg:h-[calc(100vh-61px)]">
                    <div className="flex h-[80vh] flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_30px_60px_-30px_rgba(0,0,0,.9)] lg:h-full">
                    <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
                        <span className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-white/12" /><span className="h-2.5 w-2.5 rounded-full bg-white/12" /><span className="h-2.5 w-2.5 rounded-full bg-white/12" /></span>
                        <span className="flex-1 truncate rounded-md bg-white/[0.04] px-3 py-1 text-center font-mono text-[11px] text-ink-mute">{liveUrl}</span>
                        <span className="chip">{site.published ? 'Live' : 'Preview'}</span>
                    </div>
                    <div className="relative min-h-0 flex-1 overflow-hidden" style={siteVars(site.palette)}>
                        {hasContent ? (
                            <div className="h-full overflow-y-auto">
                                <SiteRenderer site={site} slug={business.slug} whatsapp={business.whatsapp_display_number || ''} preview />
                            </div>
                        ) : (
                            <div className="flex h-full flex-col items-center justify-center bg-canvas p-8 text-center">
                                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-white/[0.03] text-ink-soft"><Sparkles size={20} /></span>
                                <p className="display mt-5 text-2xl text-ink">Your talking website appears here</p>
                                <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-mute">Add the business&apos;s current website on the left and press Generate. The voice assistant sits in the corner, ready to talk.</p>
                            </div>
                        )}
                        {hasContent && (
                            <TalkWidget slug={business.slug} agentName={c.agent_name} businessName={c.brand_name} nudge={c.agent_nudge} lang={site.lang} preview quiet={site.template === 'cinema'} />
                        )}
                    </div>
                    </div>
                </section>
            </div>

            {toast && (
                <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 px-4" role="status">
                    <div className={`panel flex items-center gap-2.5 bg-raised px-4 py-3 text-sm animate-rise ${toast.type === 'error' ? 'text-bad' : 'text-ink'}`}>
                        {toast.type === 'error' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} className="text-ok" />} {toast.message}
                    </div>
                </div>
            )}
        </main>
    );
}

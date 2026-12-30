'use client';
// ═══════════════════════════════════════════════════════════════════════════
// THE QUESTIONNAIRE — eight short steps that tell Reysponde everything a new
// business's receptionist and website need. Used by the public link
// (/start/:token) and by admins in the command center ("New agent").
// Progress is kept on the device, so people can stop and come back.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import {
    ArrowLeft, ArrowRight, Building2, Car, Check, Dumbbell, Globe, Loader2, MessageCircle, PawPrint, Phone, Plus, Scale,
    Scissors, Smile, Sparkles, Stethoscope, UtensilsCrossed, Wrench, X,
} from 'lucide-react';
import { Wordmark } from '@/components/brand/Brand';
import { COPY, STEP_IDS } from '@/components/onboarding/copy';
import {
    BOOKING_METHODS, BOOKING_MODES, CUSTOMER_LANGUAGES, DAYS, DAYS_SHORT, GOALS, INDUSTRIES, LIMITS, LOOKS, PAYMENTS, STYLES,
    TIMEZONE_CHOICES, TONES, emptyAnswers, industryById,
} from '@/lib/onboarding/options';

const ICONS = {
    dental: Smile, medical: Stethoscope, beauty: Scissors, restaurant: UtensilsCrossed, fitness: Dumbbell, legal: Scale,
    realestate: Building2, home: Wrench, auto: Car, vet: PawPrint, other: Sparkles,
};

// ─── Storage (device only; any failure just means no saved progress) ────────
function readSaved(key) {
    if (!key) return null;
    try { return JSON.parse(window.localStorage.getItem(key) || 'null'); } catch { return null; }
}
function writeSaved(key, value) {
    if (!key) return;
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode, full storage */ }
}
export function clearSaved(key) {
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
}

function browserTimezone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; }
}

function setIn(obj, path, value) {
    const [head, ...rest] = path.split('.');
    if (!rest.length) return { ...obj, [head]: value };
    return { ...obj, [head]: setIn(obj[head] || {}, rest.join('.'), value) };
}

function freshAnswers(lang, prefillName) {
    const a = emptyAnswers(lang);
    a.business.name = prefillName || '';
    const tz = browserTimezone();
    if (tz) a.timezone = tz;
    return a;
}

// ─── Small building blocks ──────────────────────────────────────────────────
function FieldLabel({ htmlFor, children, optional, t }) {
    return (
        <label htmlFor={htmlFor} className="field-label flex items-baseline justify-between gap-3">
            <span>{children}</span>
            {optional && <span className="text-[11px] font-normal text-ink-mute">{t.optional}</span>}
        </label>
    );
}

function TextField({ id, label, value, onChange, placeholder, optional, multiline, rows = 3, hint, t, type = 'text', inputMode, autoComplete, maxLength, inputRef, invalid }) {
    const common = {
        id,
        value: value || '',
        onChange: (e) => onChange(e.target.value),
        placeholder,
        maxLength,
        'aria-invalid': invalid || undefined,
        className: `field ${multiline ? 'resize-y' : ''} ${invalid ? 'border-bad/60' : ''}`,
    };
    return (
        <div>
            {label && <FieldLabel htmlFor={id} optional={optional} t={t}>{label}</FieldLabel>}
            {multiline
                ? <textarea {...common} rows={rows} ref={inputRef} />
                : <input {...common} type={type} inputMode={inputMode} autoComplete={autoComplete} ref={inputRef} />}
            {hint && <p className="field-hint">{hint}</p>}
        </div>
    );
}

function Chips({ label, options, value, onChange, multi = false, lang, optional, t }) {
    const selected = (id) => (multi ? value.includes(id) : value === id);
    const toggle = (id) => {
        if (!multi) return onChange(id);
        return onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
    };
    return (
        <fieldset>
            <legend className="field-label flex w-full items-baseline justify-between gap-3">
                <span>{label}</span>
                {optional && <span className="text-[11px] font-normal text-ink-mute">{t.optional}</span>}
            </legend>
            <div className="flex flex-wrap gap-2">
                {options.map((o) => {
                    const on = selected(o.id);
                    return (
                        <button
                            key={o.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggle(o.id)}
                            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm ${on ? 'border-line-strong bg-white/[0.1] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,.08)]' : 'border-line bg-white/[0.02] text-ink-soft hover:border-line-strong hover:text-ink'}`}
                        >
                            {on && <Check size={14} className="-ml-0.5" />}
                            {o[lang]}
                        </button>
                    );
                })}
            </div>
        </fieldset>
    );
}

function Cards({ label, options, value, onChange, lang, columns = 'sm:grid-cols-2', render }) {
    return (
        <fieldset>
            {label && <legend className="field-label">{label}</legend>}
            <div role="radiogroup" className={`grid gap-2.5 ${columns}`}>
                {options.map((o) => {
                    const on = value === o.id;
                    return (
                        <button
                            key={o.id}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => onChange(o.id)}
                            className={`relative rounded-2xl border p-4 text-left ${on ? 'border-platinum/40 bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,.08)]' : 'border-line bg-white/[0.02] hover:border-line-strong'}`}
                        >
                            {render ? render(o, on) : (
                                <>
                                    <span className="block pr-6 text-sm font-medium text-ink">{o[lang]}</span>
                                    {o.hint && <span className="mt-1 block text-xs leading-relaxed text-ink-mute">{o.hint[lang]}</span>}
                                </>
                            )}
                            <span className={`absolute right-3.5 top-3.5 grid h-5 w-5 place-items-center rounded-full border ${on ? 'border-transparent bg-platinum text-canvas' : 'border-line-strong'}`}>
                                {on && <Check size={12} strokeWidth={3} />}
                            </span>
                        </button>
                    );
                })}
            </div>
        </fieldset>
    );
}

function Switch({ on, onChange, labelOn, labelOff, disabled }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(!on)}
            className="group inline-flex items-center gap-2 text-sm disabled:cursor-not-allowed"
        >
            <span className={`relative block h-6 w-10 shrink-0 rounded-full border transition-colors ${on ? 'border-transparent bg-platinum' : 'border-line-strong bg-white/[0.04]'}`}>
                <span className={`absolute left-[3px] top-[3px] block h-4 w-4 rounded-full transition-transform duration-200 ${on ? 'translate-x-4 bg-canvas' : 'translate-x-0 bg-ink-mute'}`} />
            </span>
            <span className={`w-16 text-left ${on ? 'text-ink' : 'text-ink-mute'}`}>{on ? labelOn : labelOff}</span>
        </button>
    );
}

function RowShell({ children, onRemove, removeLabel }) {
    return (
        <div className="panel-flat relative p-4 pr-12 animate-rise">
            {children}
            <button type="button" onClick={onRemove} className="btn btn-ghost btn-icon btn-sm absolute right-2 top-2" aria-label={removeLabel} title={removeLabel}>
                <X size={15} />
            </button>
        </div>
    );
}

// ─── Steps ──────────────────────────────────────────────────────────────────
function StepBasics({ a, up, t, lang, nameRef, invalid }) {
    return (
        <div className="space-y-7">
            <TextField id="q-name" label={t.f.name} value={a.business.name} onChange={(v) => up('business.name', v)} placeholder={t.f.namePh} t={t} autoComplete="organization" maxLength={80} inputRef={nameRef} invalid={invalid && !a.business.name.trim()} />
            <fieldset>
                <legend className="field-label">{t.f.type}</legend>
                <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {INDUSTRIES.map((ind) => {
                        const Icon = ICONS[ind.id] || Sparkles;
                        const on = a.business.type === ind.id;
                        return (
                            <button
                                key={ind.id}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => up('business.type', ind.id)}
                                className={`flex min-h-[3.25rem] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[0.8125rem] leading-snug ${on ? 'border-platinum/40 bg-white/[0.08] text-ink' : 'border-line bg-white/[0.02] text-ink-soft hover:border-line-strong hover:text-ink'}`}
                            >
                                <Icon size={16} className={on ? 'text-ink' : 'text-ink-mute'} />
                                {ind[lang]}
                            </button>
                        );
                    })}
                </div>
            </fieldset>
            {a.business.type === 'other' && (
                <TextField id="q-type-other" label={t.f.typeOther} value={a.business.type_other} onChange={(v) => up('business.type_other', v)} placeholder={t.f.typeOtherPh} t={t} maxLength={60} />
            )}
            <TextField id="q-city" label={t.f.city} value={a.business.city} onChange={(v) => up('business.city', v)} placeholder={t.f.cityPh} t={t} optional autoComplete="address-level2" maxLength={80} />
            <TextField id="q-summary" label={t.f.summary} value={a.business.summary} onChange={(v) => up('business.summary', v)} placeholder={t.f.summaryPh} t={t} multiline rows={3} maxLength={600} invalid={invalid && a.business.summary.trim().length < 10} />
            <Chips label={t.f.languages} options={CUSTOMER_LANGUAGES} value={a.business.languages} onChange={(v) => up('business.languages', v)} lang={lang} t={t} />
        </div>
    );
}

function StepServices({ a, up, t, lang }) {
    const examples = (industryById(a.business.type) || industryById('other')).services[lang];
    const set = (i, field, v) => up('services', a.services.map((s, j) => (j === i ? { ...s, [field]: v } : s)));
    return (
        <div className="space-y-7">
            <div className="space-y-3">
                {a.services.map((s, i) => (
                    <RowShell key={i} onRemove={() => up('services', a.services.filter((_, j) => j !== i))} removeLabel={t.remove}>
                        <div className="grid gap-3 sm:grid-cols-[1fr_8.5rem_7rem]">
                            <TextField id={`q-svc-${i}`} label={i === 0 ? t.f.serviceName : null} value={s.name} onChange={(v) => set(i, 'name', v)} placeholder={examples[i % examples.length]} t={t} maxLength={80} />
                            <TextField id={`q-svc-p-${i}`} label={i === 0 ? t.f.price : null} value={s.price} onChange={(v) => set(i, 'price', v)} placeholder={t.f.pricePh} t={t} maxLength={40} />
                            <TextField id={`q-svc-d-${i}`} label={i === 0 ? t.f.duration : null} value={s.duration} onChange={(v) => set(i, 'duration', v)} placeholder={t.f.durationPh} t={t} maxLength={40} />
                        </div>
                        {s.name && (
                            <div className="mt-3">
                                <TextField id={`q-svc-n-${i}`} value={s.note} onChange={(v) => set(i, 'note', v)} placeholder={`${t.f.note}: ${t.f.notePh}`} t={t} maxLength={200} />
                            </div>
                        )}
                    </RowShell>
                ))}
                {a.services.length < LIMITS.services && (
                    <button type="button" onClick={() => up('services', [...a.services, { name: '', price: '', duration: '', note: '' }])} className="btn btn-secondary btn-sm">
                        <Plus size={14} /> {t.add}
                    </button>
                )}
            </div>
            <TextField id="q-pricing" label={t.f.pricingNote} value={a.pricing_note} onChange={(v) => up('pricing_note', v)} placeholder={t.f.pricingNotePh} t={t} optional multiline rows={2} maxLength={400} />
        </div>
    );
}

function StepHours({ a, up, t, lang }) {
    const set = (day, patch) => up('hours', a.hours.map((h) => (h.day === day ? { ...h, ...patch } : h)));
    const copyMonday = () => {
        const mon = a.hours[0];
        up('hours', a.hours.map((h) => (h.day >= 1 && h.day <= 4 ? { ...h, open: mon.open, from: mon.from, to: mon.to } : h)));
    };
    const tzKnown = TIMEZONE_CHOICES.some(([v]) => v === a.timezone);
    return (
        <div className="space-y-7">
            <fieldset>
                <legend className="field-label flex w-full items-center justify-between gap-3">
                    <span>{t.f.hours}</span>
                    <button type="button" onClick={copyMonday} className="text-xs font-normal text-ink-mute underline-offset-2 hover:text-ink hover:underline">{t.f.copyWeekdays}</button>
                </legend>
                <div className="panel-flat divide-y divide-line">
                    {a.hours.map((h) => (
                        <div key={h.day} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                            <span className="w-[5.5rem] text-sm text-ink">
                                <span className="sm:hidden">{DAYS_SHORT[lang][h.day]}</span>
                                <span className="hidden sm:inline">{DAYS[lang][h.day]}</span>
                            </span>
                            <Switch on={h.open} onChange={(v) => set(h.day, { open: v })} labelOn={t.f.open} labelOff={t.f.closed} />
                            {h.open && (
                                <span className="flex items-center gap-2 sm:ml-auto">
                                    <input type="time" aria-label={`${DAYS[lang][h.day]} ${lang === 'es' ? 'abre' : 'opens'}`} value={h.from} onChange={(e) => set(h.day, { from: e.target.value })} className="field num h-9 w-[8.5rem] px-2.5 py-0 [color-scheme:dark]" />
                                    <span className="text-ink-mute">–</span>
                                    <input type="time" aria-label={`${DAYS[lang][h.day]} ${lang === 'es' ? 'cierra' : 'closes'}`} value={h.to} onChange={(e) => set(h.day, { to: e.target.value })} className="field num h-9 w-[8.5rem] px-2.5 py-0 [color-scheme:dark]" />
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </fieldset>
            <TextField id="q-hours-note" label={t.f.hoursNote} value={a.hours_note} onChange={(v) => up('hours_note', v)} placeholder={t.f.hoursNotePh} t={t} optional maxLength={300} />
            <TextField id="q-address" label={t.f.address} value={a.address} onChange={(v) => up('address', v)} placeholder={t.f.addressPh} t={t} optional autoComplete="street-address" maxLength={200} />
            <TextField id="q-directions" label={t.f.directions} value={a.directions} onChange={(v) => up('directions', v)} placeholder={t.f.directionsPh} t={t} optional maxLength={300} />
            <div>
                <FieldLabel htmlFor="q-tz" t={t}>{t.f.timezone}</FieldLabel>
                <select id="q-tz" value={a.timezone} onChange={(e) => up('timezone', e.target.value)} className="field">
                    {!tzKnown && <option value={a.timezone}>{a.timezone.replace(/_/g, ' ')}</option>}
                    {TIMEZONE_CHOICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
            </div>
        </div>
    );
}

function StepBooking({ a, up, t, lang }) {
    return (
        <div className="space-y-7">
            <Chips label={t.f.methods} options={BOOKING_METHODS} value={a.booking.methods} onChange={(v) => up('booking.methods', v)} multi lang={lang} t={t} optional />
            <Cards label={t.f.mode} options={BOOKING_MODES} value={a.booking.mode} onChange={(v) => up('booking.mode', v)} lang={lang} />
            <TextField id="q-cancel" label={t.f.cancellation} value={a.booking.cancellation} onChange={(v) => up('booking.cancellation', v)} placeholder={t.f.cancellationPh} t={t} optional multiline rows={2} maxLength={400} />
            <Chips label={t.f.payments} options={PAYMENTS} value={a.booking.payments} onChange={(v) => up('booking.payments', v)} multi lang={lang} t={t} optional />
            <TextField id="q-prepare" label={t.f.prepare} value={a.booking.prepare} onChange={(v) => up('booking.prepare', v)} placeholder={t.f.preparePh} t={t} optional multiline rows={2} maxLength={400} />
        </div>
    );
}

function StepFaqs({ a, up, t }) {
    const set = (i, field, v) => up('faqs', a.faqs.map((f, j) => (j === i ? { ...f, [field]: v } : f)));
    return (
        <div className="space-y-3">
            {a.faqs.map((f, i) => (
                <RowShell key={i} onRemove={() => up('faqs', a.faqs.filter((_, j) => j !== i))} removeLabel={t.remove}>
                    <TextField id={`q-faq-q-${i}`} label={t.f.question} value={f.q} onChange={(v) => set(i, 'q', v)} t={t} maxLength={160} />
                    <div className="mt-3">
                        <TextField id={`q-faq-a-${i}`} label={t.f.answer} value={f.a} onChange={(v) => set(i, 'a', v)} placeholder={t.f.answerPh} t={t} multiline rows={2} maxLength={600} />
                    </div>
                </RowShell>
            ))}
            {a.faqs.length < LIMITS.faqs && (
                <button type="button" onClick={() => up('faqs', [...a.faqs, { q: '', a: '' }])} className="btn btn-secondary btn-sm">
                    <Plus size={14} /> {t.f.addQuestion}
                </button>
            )}
        </div>
    );
}

function StepReceptionist({ a, up, t, lang }) {
    const speaksSpanish = a.business.languages !== 'en';
    return (
        <div className="space-y-7">
            <TextField id="q-agent" label={t.f.agentName} value={a.agent.name} onChange={(v) => up('agent.name', v)} placeholder={t.f.agentNamePh} hint={t.f.agentNameHint} t={t} optional maxLength={30} />
            <Cards label={t.f.tone} options={TONES} value={a.agent.tone} onChange={(v) => up('agent.tone', v)} lang={lang} />
            {speaksSpanish && (
                <Chips label={t.f.formality} options={[{ id: 'usted', en: t.f.usted, es: t.f.usted }, { id: 'tu', en: t.f.tu, es: t.f.tu }]} value={a.agent.formality} onChange={(v) => up('agent.formality', v)} lang={lang} t={t} />
            )}
            <Chips label={t.f.goal} options={GOALS} value={a.agent.goal} onChange={(v) => up('agent.goal', v)} lang={lang} t={t} />
            <TextField id="q-never" label={t.f.never} value={a.agent.never} onChange={(v) => up('agent.never', v)} placeholder={t.f.neverPh} t={t} optional multiline rows={2} maxLength={400} />
            <TextField id="q-escalate" label={t.f.escalate} value={a.agent.escalate} onChange={(v) => up('agent.escalate', v)} placeholder={t.f.escalatePh} t={t} optional multiline rows={2} maxLength={400} />
        </div>
    );
}

function ChannelRow({ icon: Icon, title, hint, children }) {
    return (
        <div className="flex items-center gap-3.5 px-4 py-3.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.03] text-ink-soft"><Icon size={16} /></span>
            <span className="min-w-0 flex-1">
                <span className="block text-sm text-ink">{title}</span>
                <span className="block text-xs text-ink-mute">{hint}</span>
            </span>
            {children}
        </div>
    );
}

function StepContact({ a, up, t, lang }) {
    const c = a.contact_public;
    const yes = lang === 'es' ? 'Sí' : 'Yes';
    const no = 'No';
    return (
        <div className="space-y-7">
            <div className="grid gap-5 sm:grid-cols-2">
                <TextField id="q-phone" label={t.f.phone} value={c.phone} onChange={(v) => up('contact_public.phone', v)} placeholder="+52 999 123 4567" t={t} optional type="tel" inputMode="tel" autoComplete="tel" maxLength={40} />
                <div>
                    <TextField id="q-wa" label={t.f.whatsapp} value={c.whatsapp} onChange={(v) => up('contact_public.whatsapp', v)} placeholder="+52 999 123 4567" t={t} optional type="tel" inputMode="tel" maxLength={40} />
                    {c.phone && !c.whatsapp && (
                        <button type="button" onClick={() => up('contact_public.whatsapp', c.phone)} className="field-hint underline-offset-2 hover:text-ink hover:underline">
                            {lang === 'es' ? 'Es el mismo que el teléfono' : 'Same as the phone'}
                        </button>
                    )}
                </div>
                <TextField id="q-email" label={t.f.email} value={c.email} onChange={(v) => up('contact_public.email', v)} placeholder="hola@sunegocio.com" t={t} optional type="email" inputMode="email" autoComplete="email" maxLength={120} />
                <TextField id="q-ig" label={t.f.instagram} value={c.instagram} onChange={(v) => up('contact_public.instagram', v)} placeholder={t.f.instagramPh} t={t} optional maxLength={80} />
            </div>
            <TextField id="q-web" label={t.f.website} value={c.website} onChange={(v) => up('contact_public.website', v)} placeholder={t.f.websitePh} t={t} optional type="url" inputMode="url" autoComplete="url" maxLength={200} />
            <fieldset>
                <legend className="field-label">{t.f.channels}</legend>
                <div className="panel-flat divide-y divide-line">
                    <ChannelRow icon={Globe} title={t.f.chWeb} hint={t.f.chWebHint}><Switch on disabled onChange={() => {}} labelOn={yes} labelOff={no} /></ChannelRow>
                    <ChannelRow icon={MessageCircle} title={t.f.chWhatsapp} hint={t.f.chWhatsappHint}><Switch on={a.channels.whatsapp} onChange={(v) => up('channels.whatsapp', v)} labelOn={yes} labelOff={no} /></ChannelRow>
                    <ChannelRow icon={Phone} title={t.f.chPhone} hint={t.f.chPhoneHint}><Switch on={a.channels.phone} onChange={(v) => up('channels.phone', v)} labelOn={yes} labelOff={no} /></ChannelRow>
                </div>
            </fieldset>
        </div>
    );
}

function StyleSketch({ id, on }) {
    // Tiny drawings of the two site styles.
    const ink = on ? 'bg-ink/80' : 'bg-ink-mute/50';
    if (id === 'cinema') {
        return (
            <span aria-hidden className="relative mb-3 block h-20 overflow-hidden rounded-lg border border-line bg-[linear-gradient(160deg,#3a2a1c,#120d0a_55%,#060505)]">
                <span className="absolute inset-0 bg-[radial-gradient(60%_70%_at_75%_20%,rgba(255,190,120,.35),transparent_60%)]" />
                <span className="absolute inset-x-0 top-6 text-center font-display text-[24px] uppercase leading-none tracking-[0.08em] text-white/85">Fuego</span>
                <span className="absolute bottom-2 right-2 h-5 w-14 rounded-md border border-white/15 bg-white/10" />
                <span className="absolute bottom-3 left-3 h-1 w-10 rounded-full bg-white/40" />
            </span>
        );
    }
    if (id === 'depth') {
        return (
            <span aria-hidden className="relative mb-3 block h-20 overflow-hidden rounded-lg border border-line bg-[linear-gradient(180deg,#1b1b24,#111117)]">
                <span className="absolute inset-x-0 top-5 text-center font-display text-[26px] leading-none tracking-tight text-white/10">SONRISA</span>
                <span className={`absolute bottom-2 left-1/2 h-11 w-7 -translate-x-1/2 rounded-t-full ${ink}`} />
                <span className="absolute left-5 top-4 h-3 w-3 rounded-full bg-ink-mute/40" />
                <span className="absolute right-6 top-9 h-4 w-4 rounded-full bg-ink-mute/30" />
            </span>
        );
    }
    return (
        <span aria-hidden className="mb-3 grid h-20 grid-cols-2 overflow-hidden rounded-lg border border-line bg-[#14141b]">
            <span className="flex flex-col justify-center gap-1.5 px-3">
                <span className={`h-1.5 w-16 rounded-full ${ink}`} />
                <span className="h-1 w-12 rounded-full bg-ink-mute/40" />
                <span className="mt-1 h-2.5 w-9 rounded-full bg-ink-mute/50" />
            </span>
            <span className="bg-[linear-gradient(135deg,#2a2a35,#1a1a22)]" />
        </span>
    );
}

function StepLook({ a, up, t, lang, mode, invalid }) {
    const admin = mode === 'admin';
    const o = a.owner;
    return (
        <div className="space-y-8">
            <fieldset>
                <legend className="field-label">{t.f.palette}</legend>
                <div role="radiogroup" className="flex flex-wrap gap-2.5">
                    {LOOKS.map((p) => {
                        const on = a.look.palette === p.id;
                        return (
                            <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => up('look.palette', p.id)}
                                className={`flex h-11 items-center gap-2.5 rounded-full border pl-1.5 pr-4 text-sm ${on ? 'border-platinum/40 bg-white/[0.08] text-ink' : 'border-line bg-white/[0.02] text-ink-soft hover:border-line-strong'}`}>
                                <span className="relative h-8 w-8 overflow-hidden rounded-full border border-white/10" style={{ background: p.id === 'auto' ? 'conic-gradient(#2F6B4F, #1F5FA8, #6D3FB8, #A8512F, #2F6B4F)' : p.swatch[1] }}>
                                    {p.id !== 'auto' && <span className="absolute inset-[5px] rounded-full" style={{ background: p.swatch[0] }} />}
                                </span>
                                {p[lang]}
                            </button>
                        );
                    })}
                </div>
            </fieldset>
            <Cards label={t.f.style} options={STYLES} value={a.look.template} onChange={(v) => up('look.template', v)} lang={lang} columns="sm:grid-cols-3"
                render={(s, on) => (
                    <>
                        <StyleSketch id={s.id} on={on} />
                        <span className="block text-sm font-medium text-ink">{s[lang]}</span>
                        <span className="mt-1 block text-xs leading-relaxed text-ink-mute">{s.hint[lang]}</span>
                    </>
                )}
            />
            <TextField id="q-highlights" label={t.f.highlights} value={a.look.highlights} onChange={(v) => up('look.highlights', v)} placeholder={t.f.highlightsPh} t={t} optional multiline rows={3} maxLength={600} />

            <section className="panel p-5 sm:p-6">
                <h2 className="text-[0.95rem] font-medium text-ink">{admin ? t.f.ownerAdmin : t.f.owner}</h2>
                <p className="mt-1 text-[0.8125rem] text-ink-mute">{admin ? t.f.ownerHintAdmin : t.f.ownerHint}</p>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    <TextField id="q-owner-name" label={t.f.ownerName} value={o.name} onChange={(v) => up('owner.name', v)} t={t} autoComplete="name" maxLength={80} optional={admin} invalid={invalid && !admin && !o.name.trim()} />
                    <TextField id="q-owner-role" label={t.f.ownerRole} value={o.role} onChange={(v) => up('owner.role', v)} placeholder={t.f.ownerRolePh} t={t} optional maxLength={60} />
                    <TextField id="q-owner-email" label={t.f.ownerEmail} value={o.email} onChange={(v) => up('owner.email', v)} t={t} type="email" inputMode="email" autoComplete="email" maxLength={120} optional={admin} invalid={invalid && !admin && !o.email.trim() && !o.phone.trim()} />
                    <TextField id="q-owner-phone" label={t.f.ownerPhone} value={o.phone} onChange={(v) => up('owner.phone', v)} t={t} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} optional={admin} invalid={invalid && !admin && !o.email.trim() && !o.phone.trim()} />
                </div>
                {!admin && (
                    <label className={`mt-5 flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm ${invalid && !a.consent ? 'border-bad/50' : 'border-line'} ${a.consent ? 'bg-white/[0.04] text-ink' : 'text-ink-soft'}`}>
                        <input type="checkbox" checked={a.consent} onChange={(e) => up('consent', e.target.checked)} aria-invalid={(invalid && !a.consent) || undefined} className="mt-0.5 h-4 w-4 shrink-0 accent-[#d9dbe4]" />
                        <span>{t.f.consent}</span>
                    </label>
                )}
            </section>
        </div>
    );
}

const STEPS = { basics: StepBasics, services: StepServices, hours: StepHours, booking: StepBooking, faqs: StepFaqs, receptionist: StepReceptionist, contact: StepContact, look: StepLook };

function stepProblem(id, a, mode) {
    if (id === 'basics') return !a.business.name.trim() || a.business.summary.trim().length < 10;
    if (id === 'look' && mode !== 'admin') {
        const o = a.owner;
        return !o.name.trim() || (!o.email.trim() && !o.phone.trim()) || !a.consent;
    }
    return false;
}

// ─── The form ───────────────────────────────────────────────────────────────
export default function Questionnaire({ initialLang = 'en', prefillName = '', storageKey = '', mode = 'invite', onSubmit, submitting = false, submitError = '', onLangChange }) {
    // Rendered on the client only (after the link or the admin is checked),
    // so reading the device's saved progress while initialising is safe.
    const [saved, setSaved] = useState(() => readSaved(storageKey));
    const [lang, setLangState] = useState(() => saved?.answers?.lang || initialLang);
    const [answers, setAnswers] = useState(() => saved?.answers || freshAnswers(initialLang, prefillName));
    const [step, setStep] = useState(-1);
    const [invalid, setInvalid] = useState(false);
    const headingRef = useRef(null);
    const nameRef = useRef(null);
    const topRef = useRef(null);
    const t = COPY[lang];
    const hasProgress = Boolean(saved?.answers?.business?.name && (saved?.step || 0) > 0);

    useEffect(() => { onLangChange?.(lang); }, [lang, onLangChange]);
    useEffect(() => { if (step >= 0) writeSaved(storageKey, { answers, step, at: Date.now() }); }, [answers, step, storageKey]);

    const setLang = (l) => {
        setLangState(l);
        setAnswers((a) => ({ ...a, lang: l }));
    };
    const up = (path, value) => setAnswers((a) => setIn(a, path, value));

    const go = (next) => {
        setInvalid(false);
        // Seed the common questions for this kind of business the first time.
        if (STEP_IDS[next] === 'faqs' && answers.faqs.length === 0 && !answers.faqs_seeded) {
            const qs = (industryById(answers.business.type) || industryById('other')).faqs[lang];
            setAnswers((a) => ({ ...a, faqs_seeded: true, faqs: qs.map((q) => ({ q, a: '' })) }));
        }
        setStep(next);
        requestAnimationFrame(() => {
            topRef.current?.scrollIntoView({ block: 'start' });
            headingRef.current?.focus({ preventScroll: true });
        });
    };

    const current = STEP_IDS[step];
    const last = step === STEP_IDS.length - 1;
    const onNext = () => {
        if (stepProblem(current, answers, mode)) {
            setInvalid(true);
            // Bring the first missing answer into view (it may be below the fold).
            requestAnimationFrame(() => {
                const el = topRef.current?.querySelector('[aria-invalid="true"]');
                el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                el?.focus({ preventScroll: true });
            });
            return;
        }
        if (last) onSubmit?.({ ...answers, lang });
        else go(step + 1);
    };

    const embedded = mode === 'admin';
    const langToggle = (
        <div role="group" aria-label={t.langLabel} className="flex rounded-full border border-line bg-white/[0.02] p-0.5 text-xs">
            {['en', 'es'].map((l) => (
                <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}
                    className={`h-7 rounded-full px-3 font-medium uppercase tracking-wide ${lang === l ? 'bg-white/[0.1] text-ink' : 'text-ink-mute hover:text-ink'}`}>
                    {l}
                </button>
            ))}
        </div>
    );

    // ── Intro ────────────────────────────────────────────────────────────
    if (step < 0) {
        return (
            <div className={embedded ? '' : 'relative min-h-[100svh] overflow-hidden bg-canvas text-ink'}>
                {!embedded && (
                    <>
                        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-20%] h-[80%] w-[140%] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(92,60,230,.12),transparent)]" />
                        <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
                            <Wordmark size={24} sub={t.brandSub} />
                            {langToggle}
                        </header>
                    </>
                )}
                {embedded && <div className="mb-6 flex justify-end">{langToggle}</div>}
                <main className={`relative z-10 mx-auto grid max-w-5xl gap-12 ${embedded ? '' : 'px-5 pb-20 pt-8 sm:px-8 sm:pt-16'} lg:grid-cols-[1.15fr_1fr] lg:gap-16`}>
                    <div className="animate-rise">
                        <p className="eyebrow">{t.intro.eyebrow}</p>
                        <h1 className="display mt-4 text-[2.75rem] leading-[1.02] sm:text-[4rem]">{t.intro.title}</h1>
                        <p className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-soft">{t.intro.lede}</p>
                        <p className="mt-4 text-sm text-ink-mute">{t.intro.time}</p>
                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            {hasProgress ? (
                                <>
                                    <button type="button" onClick={() => go(Math.min(saved.step, STEP_IDS.length - 1))} className="btn btn-primary btn-lg">{t.intro.resume} <ArrowRight size={16} /></button>
                                    <button type="button" onClick={() => { setAnswers(freshAnswers(lang, prefillName)); setSaved(null); go(0); }} className="btn btn-ghost">{t.intro.restart}</button>
                                </>
                            ) : (
                                <button type="button" onClick={() => go(0)} className="btn btn-primary btn-lg">{t.intro.start} <ArrowRight size={16} /></button>
                            )}
                        </div>
                        {!embedded && <p className="mt-8 max-w-md text-xs leading-relaxed text-ink-mute">{t.intro.privacy}</p>}
                    </div>
                    <ol className="space-y-2.5 self-center animate-rise" style={{ animationDelay: '90ms' }}>
                        {t.intro.items.map(([title, body], i) => (
                            <li key={title} className="panel flex items-center gap-4 p-4">
                                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line-strong font-mono text-xs text-ink-soft num">{String(i + 1).padStart(2, '0')}</span>
                                <span>
                                    <span className="block text-sm font-medium text-ink">{title}</span>
                                    <span className="block text-[0.8125rem] text-ink-mute">{body}</span>
                                </span>
                            </li>
                        ))}
                    </ol>
                </main>
            </div>
        );
    }

    // ── Steps ────────────────────────────────────────────────────────────
    const Step = STEPS[current];
    const meta = t.steps[current];
    const problem = invalid && stepProblem(current, answers, mode);
    const needText = current === 'basics' ? t.need.basics : current === 'look' && mode !== 'admin' ? t.need.look : '';

    return (
        <div ref={topRef} className={embedded ? 'scroll-mt-20' : 'flex min-h-[100svh] flex-col bg-canvas text-ink'}>
            <header className={`sticky z-30 border-b border-line bg-canvas/85 backdrop-blur-xl ${embedded ? 'top-14 -mx-5 px-5 sm:-mx-8 sm:px-8 lg:top-0' : 'top-0'}`}>
                <div className={`mx-auto flex h-14 items-center justify-between gap-3 ${embedded ? 'max-w-2xl' : 'max-w-2xl px-5'}`}>
                    {embedded ? <span className="text-sm text-ink-mute num">{t.stepOf(step + 1, STEP_IDS.length)}</span> : <Wordmark size={20} />}
                    <div className="flex items-center gap-3">
                        {!embedded && <span className="hidden text-xs text-ink-mute num sm:inline">{t.stepOf(step + 1, STEP_IDS.length)}</span>}
                        {langToggle}
                    </div>
                </div>
                <div className="h-px w-full bg-line" aria-hidden>
                    <div className="h-px bg-[linear-gradient(90deg,#c8cbd8,#f6f7fb)] transition-[width] duration-500 ease-out" style={{ width: `${((step + 1) / STEP_IDS.length) * 100}%` }} />
                </div>
            </header>

            <main className={`mx-auto w-full max-w-2xl flex-1 ${embedded ? 'pb-10 pt-8' : 'px-5 pb-16 pt-10 sm:pt-14'}`}>
                <div key={current} className="animate-rise">
                    <p className="eyebrow">{t.stepOf(step + 1, STEP_IDS.length)} · {meta.label}</p>
                    <h1 ref={headingRef} tabIndex={-1} className="display mt-3 text-[2.1rem] leading-[1.05] outline-none sm:text-[2.75rem]">{meta.title}</h1>
                    <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">{meta.lede}</p>
                    <div className="mt-9">
                        <Step a={answers} up={up} t={t} lang={lang} mode={mode} invalid={invalid} nameRef={nameRef} />
                    </div>
                </div>
            </main>

            <footer className="sticky bottom-0 z-30 border-t border-line bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
                <div className={`mx-auto max-w-2xl py-3 ${embedded ? '' : 'px-5'}`}>
                    {(problem && needText) || submitError ? (
                        <p role="alert" className="mb-2.5 text-[0.8125rem] text-bad">{submitError && !problem ? submitError : needText}</p>
                    ) : null}
                    <div className="flex items-center justify-between gap-3">
                        <button type="button" onClick={() => go(step - 1)} disabled={submitting} className="btn btn-ghost">
                            <ArrowLeft size={16} /> {step === 0 ? (lang === 'es' ? 'Inicio' : 'Start') : t.back}
                        </button>
                        {!embedded && <span className="hidden text-xs text-ink-mute md:inline">{t.saved}</span>}
                        <button type="button" onClick={onNext} disabled={submitting} className="btn btn-primary btn-lg">
                            {submitting ? <><Loader2 size={16} className="animate-spin" /> {t.saving}</> : last ? (embedded ? t.submitAdmin : t.submit) : <>{t.next} <ArrowRight size={16} /></>}
                        </button>
                    </div>
                </div>
            </footer>
        </div>
    );
}

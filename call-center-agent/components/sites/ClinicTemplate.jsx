// "Clinic" template: a one-page site for appointment-based local businesses
// (clinics, dentists, salons, studios). Pure render from site content;
// empty fields hide their section, so nothing invented has to fill a gap.

import { Phone, MapPin, Clock, Mail, Mic, ArrowRight, MessageCircle } from 'lucide-react';
import TalkWidget, { TalkButton } from '@/components/sites/TalkWidget';
import { Reveal, Kinetic, CountUp } from '@/components/sites/Motion';
import { PALETTES, LABELS } from '@/lib/sites/schema';

export function telHref(phone) {
    const digits = String(phone || '').replace(/[^\d+]/g, '');
    return digits ? `tel:${digits}` : null;
}

function mapsHref(address) {
    return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null;
}

// CSS variables for a site's palette (also used by the editor's preview frame).
export function siteVars(palette) {
    const p = PALETTES[palette] || PALETTES.sage;
    return {
        '--accent': p.accent, '--accent-soft': p.accentSoft, '--ink': p.ink, '--muted': p.muted,
        '--bg': p.bg, '--surface': p.surface, '--line': p.line,
    };
}

function Section({ id, children, tone = 'bg' }) {
    return (
        <section id={id} className="px-5 sm:px-8 py-16 sm:py-24" style={{ background: tone === 'surface' ? 'var(--surface)' : 'var(--bg)' }}>
            <div className="max-w-6xl mx-auto">{children}</div>
        </section>
    );
}

// With `motion` (Depth sites) headings assemble word by word and blocks ease
// in as they arrive; without it everything renders plainly (Classic).
function Heading({ motion, text, className }) {
    return motion ? <Kinetic as="h2" text={text} className={className} /> : <h2 className={className}>{text}</h2>;
}

function In({ motion, delay = 0, as = 'div', className, style, children }) {
    if (!motion) {
        const Tag = as;
        return <Tag className={className} style={style}>{children}</Tag>;
    }
    return <Reveal as={as} delay={delay} className={className} style={style}>{children}</Reveal>;
}

export function waHref(number, text) {
    const digits = String(number || '').replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}

// `hero` (optional) replaces the default hero section; the Depth template
// passes its layered parallax hero and reuses everything else from here.
export default function ClinicTemplate({ site, slug, whatsapp = '', preview = false, hero = null, motion = false }) {
    const c = site.content || {};
    const p = PALETTES[site.palette] || PALETTES.sage;
    const lang = site.lang === 'es' ? 'es' : 'en';
    const t = LABELS[lang];
    const images = site.images || {};
    const brand = c.brand_name || '';
    const agent = c.agent_name || t.assistant;
    const tel = telHref(c.phone);
    const maps = mapsHref(c.address);
    // The business's AI agent on WhatsApp (number verified by the admin "Test connection").
    const wa = waHref(whatsapp, t.whatsappText);
    const hasServices = c.services?.length > 0;
    const hasVisit = c.address || c.phone || c.email || c.hours?.length || whatsapp;
    const hasFaq = c.faqs?.length > 0;
    const hasAbout = c.about_body;

    const vars = { ...siteVars(site.palette), background: 'var(--bg)', color: 'var(--ink)' };
    const btnPrimary = 'inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm !font-semibold text-white shadow-lg hover:opacity-90';
    const btnGhost = 'inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm !font-semibold border hover:opacity-80';
    const h2 = 'text-3xl sm:text-4xl !font-semibold !tracking-tight leading-tight';

    return (
        <div lang={lang} className={`${preview ? 'relative' : 'min-h-screen'} w-full overflow-x-clip`} style={vars}>
            {/* Header */}
            <header className="sticky top-0 z-40 backdrop-blur-md border-b" style={{ background: `${p.bg}E6`, borderColor: 'var(--line)' }}>
                <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
                    <a href="#top" className="text-lg !font-semibold !tracking-tight truncate" style={{ color: 'var(--ink)' }}>{brand}</a>
                    <nav className="hidden md:flex items-center gap-7 text-sm" style={{ color: 'var(--muted)' }}>
                        {hasServices && <a href="#services" className="hover:opacity-70">{t.services}</a>}
                        {hasAbout && <a href="#about" className="hover:opacity-70">{t.about}</a>}
                        {hasVisit && <a href="#visit" className="hover:opacity-70">{t.visit}</a>}
                        {hasFaq && <a href="#faq" className="hover:opacity-70">{t.faq}</a>}
                    </nav>
                    <div className="flex items-center gap-2 shrink-0">
                        {tel && (
                            <a href={tel} className="hidden sm:inline-flex items-center gap-1.5 text-sm !font-semibold px-3 py-2 rounded-full" style={{ color: 'var(--accent)' }}>
                                <Phone size={15} /> {c.phone}
                            </a>
                        )}
                        <TalkButton disabled={preview} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm !font-semibold text-white" style={{ background: 'var(--accent)' }}>
                            <Mic size={15} /> {c.cta_label || t.talk}
                        </TalkButton>
                    </div>
                </div>
            </header>

            {/* Hero */}
            {hero || (
                <section id="top" className="relative overflow-hidden">
                    {images.hero && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={images.hero} alt="" className="absolute inset-0 w-full h-full object-cover" />
                    )}
                    {/* Phones: text sits on top of the photo, so wash it out evenly. Wider screens: fade from the text side only. */}
                    <div className="absolute inset-0 sm:hidden" style={{ background: images.hero ? `${p.bg}E0` : 'var(--accent-soft)' }} />
                    <div className="absolute inset-0 hidden sm:block" style={{ background: images.hero ? `linear-gradient(90deg, ${p.bg} 0%, ${p.bg}F2 34%, ${p.bg}99 58%, ${p.bg}00 100%)` : 'var(--accent-soft)' }} />
                    <div className="relative max-w-6xl mx-auto px-5 sm:px-8 py-24 sm:py-36">
                        <div className="max-w-xl">
                            {c.hero_kicker && <p className="text-xs uppercase tracking-[0.2em] !font-semibold mb-5" style={{ color: 'var(--accent)' }}>{c.hero_kicker}</p>}
                            <h1 className="text-4xl sm:text-6xl !font-semibold !tracking-tight leading-[1.05]">{c.hero_headline || brand}</h1>
                            {c.hero_lede && <p className="mt-6 text-lg leading-relaxed" style={{ color: 'var(--muted)' }}>{c.hero_lede}</p>}
                            <div className="mt-9 flex flex-wrap gap-3">
                                <TalkButton disabled={preview} className={btnPrimary} style={{ background: 'var(--accent)' }}>
                                    <Mic size={16} /> {c.cta_label || t.talk}
                                </TalkButton>
                                {wa && (
                                    <a href={wa} target="_blank" rel="noopener noreferrer" className={btnGhost} style={{ borderColor: 'var(--line)', background: 'var(--surface)', color: 'var(--ink)' }}>
                                        <MessageCircle size={16} style={{ color: '#1DA851' }} /> {t.whatsapp}
                                    </a>
                                )}
                                {tel && (
                                    <a href={tel} className={btnGhost} style={{ borderColor: 'var(--line)', background: 'var(--surface)', color: 'var(--ink)' }}>
                                        <Phone size={16} /> {t.call}
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* Services */}
            {hasServices && (
                <Section id="services" tone="surface">
                    <div className="grid lg:grid-cols-[1fr_1.4fr] gap-12 items-start">
                        <div className="lg:sticky lg:top-28">
                            <Heading motion={motion} className={h2} text={c.services_heading || t.services} />
                            {c.services_intro && <p className="mt-4 text-base leading-relaxed" style={{ color: 'var(--muted)' }}>{c.services_intro}</p>}
                            {images.services && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={images.services} alt="" className="mt-8 w-full aspect-[4/3] object-cover rounded-2xl" />
                            )}
                        </div>
                        <ul className="grid sm:grid-cols-2 gap-4">
                            {c.services.map((s, i) => (
                                <In motion={motion} as="li" delay={(i % 2) * 90 + Math.floor(i / 2) * 60} key={i} className="rounded-2xl p-6 border" style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}>
                                    <span className="inline-flex w-9 h-9 rounded-full items-center justify-center text-sm !font-semibold mb-4" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
                                    <h3 className="text-lg !font-semibold !tracking-tight">{s.name}</h3>
                                    {s.description && <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{s.description}</p>}
                                </In>
                            ))}
                        </ul>
                    </div>
                </Section>
            )}

            {/* Highlights */}
            {c.highlights?.length > 0 && (
                <Section id="why">
                    <div className="grid md:grid-cols-3 gap-8">
                        {c.highlights.map((h, i) => (
                            <In motion={motion} delay={i * 120} key={i} className="border-t pt-6" style={{ borderColor: 'var(--accent)' }}>
                                {motion && /\d/.test(h.title || '')
                                    ? <CountUp as="h3" text={h.title} className="text-xl !font-semibold !tracking-tight" />
                                    : <h3 className="text-xl !font-semibold !tracking-tight">{h.title}</h3>}
                                {h.body && <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{h.body}</p>}
                            </In>
                        ))}
                    </div>
                </Section>
            )}

            {/* About */}
            {hasAbout && (
                <Section id="about" tone="surface">
                    <div className="grid md:grid-cols-2 gap-12 items-center">
                        {images.about && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <In motion={motion}><img src={images.about} alt="" className="w-full aspect-[4/3] object-cover rounded-2xl" /></In>
                        )}
                        <div className={images.about ? '' : 'md:col-span-2 max-w-3xl'}>
                            <Heading motion={motion} className={h2} text={c.about_heading || t.about} />
                            {c.about_body.split(/\n+/).map((para, i) => (
                                <p key={i} className="mt-5 text-base leading-relaxed" style={{ color: 'var(--muted)' }}>{para}</p>
                            ))}
                        </div>
                    </div>
                </Section>
            )}

            {/* Visit */}
            {hasVisit && (
                <Section id="visit">
                    <Heading motion={motion} className={h2} text={c.visit_heading || t.visit} />
                    <div className={`mt-10 grid gap-6 ${c.hours?.length ? 'md:grid-cols-2' : 'max-w-xl'}`}>
                        {c.hours?.length > 0 && (
                            <div className="rounded-2xl p-7 border" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
                                <p className="flex items-center gap-2 text-sm !font-semibold mb-4" style={{ color: 'var(--accent)' }}><Clock size={16} /> {t.hours}</p>
                                <dl className="divide-y" style={{ borderColor: 'var(--line)' }}>
                                    {c.hours.map((h, i) => (
                                        <div key={i} className="flex justify-between gap-4 py-2.5 text-sm" style={{ borderColor: 'var(--line)' }}>
                                            <dt style={{ color: 'var(--muted)' }}>{h.days}</dt>
                                            <dd className="!font-semibold text-right">{h.hours}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        )}
                        <div className="rounded-2xl p-7 border space-y-5" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
                            {c.address && (
                                <div>
                                    <p className="flex items-center gap-2 text-sm !font-semibold mb-1.5" style={{ color: 'var(--accent)' }}><MapPin size={16} /> {t.address}</p>
                                    <p className="text-sm">{c.address}</p>
                                    {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm !font-semibold" style={{ color: 'var(--accent)' }}>{t.directions} <ArrowRight size={14} /></a>}
                                </div>
                            )}
                            {c.phone && (
                                <div>
                                    <p className="flex items-center gap-2 text-sm !font-semibold mb-1.5" style={{ color: 'var(--accent)' }}><Phone size={16} /> {t.phone}</p>
                                    <a href={tel || undefined} className="text-sm">{c.phone}</a>
                                </div>
                            )}
                            {wa && (
                                <div>
                                    <p className="flex items-center gap-2 text-sm !font-semibold mb-1.5" style={{ color: 'var(--accent)' }}><MessageCircle size={16} /> {t.whatsapp}</p>
                                    <a href={wa} target="_blank" rel="noopener noreferrer" className="text-sm">{whatsapp}</a>
                                </div>
                            )}
                            {c.email && (
                                <div>
                                    <p className="flex items-center gap-2 text-sm !font-semibold mb-1.5" style={{ color: 'var(--accent)' }}><Mail size={16} /> {t.email}</p>
                                    <a href={`mailto:${c.email}`} className="text-sm break-all">{c.email}</a>
                                </div>
                            )}
                        </div>
                    </div>
                </Section>
            )}

            {/* FAQ */}
            {hasFaq && (
                <Section id="faq" tone="surface">
                    <Heading motion={motion} className={h2} text={t.faqHeading} />
                    <div className="mt-10 max-w-3xl divide-y border-y" style={{ borderColor: 'var(--line)' }}>
                        {c.faqs.map((f, i) => (
                            <details key={i} className="group py-5" style={{ borderColor: 'var(--line)' }}>
                                <summary className="flex justify-between gap-4 cursor-pointer list-none text-base !font-semibold">
                                    {f.q}
                                    <span className="shrink-0 transition-transform group-open:rotate-45" style={{ color: 'var(--accent)' }}>+</span>
                                </summary>
                                <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{f.a}</p>
                            </details>
                        ))}
                    </div>
                </Section>
            )}

            {/* Closing call to action */}
            {(c.cta_heading || c.cta_body) && (
                <section className="px-5 sm:px-8 py-20" style={{ background: 'var(--accent)', color: '#fff' }}>
                    <div className="max-w-3xl mx-auto text-center">
                        <h2 className="text-3xl sm:text-4xl !font-semibold !tracking-tight">{c.cta_heading}</h2>
                        {c.cta_body && <p className="mt-4 text-base opacity-85">{c.cta_body}</p>}
                        <TalkButton disabled={preview} className="mt-8 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm !font-semibold bg-white" style={{ color: 'var(--accent)' }}>
                            <Mic size={16} /> {t.talkTo(agent)}
                        </TalkButton>
                    </div>
                </section>
            )}

            <footer className="px-5 sm:px-8 py-10 border-t text-sm" style={{ borderColor: 'var(--line)', color: 'var(--muted)', background: 'var(--bg)' }}>
                <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between gap-3">
                    <p>© {new Date().getFullYear()} {brand}. {t.rights}</p>
                    {c.tagline && <p>{c.tagline}</p>}
                </div>
            </footer>

            {/* The editor shows its own widget pinned to the preview frame. */}
            {!preview && <TalkWidget slug={slug} agentName={agent} businessName={brand} nudge={c.agent_nudge} lang={lang} />}
        </div>
    );
}

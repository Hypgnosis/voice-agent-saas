// ═══════════════════════════════════════════════════════════════════════════
// ONBOARDING ANSWERS — server side of the "New business" questionnaire.
//   sanitizeAnswers()  the only way answers get in: known fields, trimmed,
//                      length-capped, enums checked. Everything else dropped.
//   composeBusiness()  turns answers into the agent's profile (description,
//                      greeting, knowledge base) and the site's settings.
// The knowledge base is built from plain templates, not by an AI, so it says
// exactly what the owner typed and nothing more.
// ═══════════════════════════════════════════════════════════════════════════
import {
    BOOKING_METHODS, BOOKING_MODES, CUSTOMER_LANGUAGES, DAYS, GOALS, INDUSTRIES, LIMITS, LOOKS, PAYMENTS, STYLES, TONES,
    emptyAnswers,
} from '@/lib/onboarding/options';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const str = (v, max) => (v === undefined || v === null ? '' : String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max));
// Multi-line text keeps its line breaks (FAQ answers, notes).
const text = (v, max) => str(String(v ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n'), max);
const oneOf = (v, list, fallback) => (list.some((o) => o.id === v) ? v : fallback);
const someOf = (v, list) => (Array.isArray(v) ? [...new Set(v.filter((x) => list.some((o) => o.id === x)))] : []);

function validTimezone(tz) {
    if (!tz || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) return false;
    try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

export function sanitizeAnswers(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const lang = src.lang === 'es' ? 'es' : 'en';
    const base = emptyAnswers(lang);
    const b = src.business || {};
    const out = {
        lang,
        business: {
            name: str(b.name, 80),
            type: oneOf(b.type, INDUSTRIES, 'other'),
            type_other: str(b.type_other, 60),
            city: str(b.city, 80),
            summary: text(b.summary, 600),
            languages: oneOf(b.languages, CUSTOMER_LANGUAGES, base.business.languages),
        },
        services: (Array.isArray(src.services) ? src.services : []).slice(0, LIMITS.services).map((s) => ({
            name: str(s?.name, 80), price: str(s?.price, 40), duration: str(s?.duration, 40), note: str(s?.note, 200),
        })).filter((s) => s.name),
        pricing_note: text(src.pricing_note, 400),
        hours: base.hours.map((def) => {
            const h = (Array.isArray(src.hours) ? src.hours : []).find((x) => Number(x?.day) === def.day) || def;
            const from = TIME.test(h.from) ? h.from : def.from;
            const to = TIME.test(h.to) ? h.to : def.to;
            return { day: def.day, open: h.open === true, from, to };
        }),
        hours_note: text(src.hours_note, 300),
        address: str(src.address, 200),
        directions: text(src.directions, 300),
        timezone: validTimezone(src.timezone) ? src.timezone : base.timezone,
        booking: {
            methods: someOf(src.booking?.methods, BOOKING_METHODS),
            mode: oneOf(src.booking?.mode, BOOKING_MODES, 'callback'),
            cancellation: text(src.booking?.cancellation, 400),
            payments: someOf(src.booking?.payments, PAYMENTS),
            prepare: text(src.booking?.prepare, 400),
        },
        faqs: (Array.isArray(src.faqs) ? src.faqs : []).slice(0, LIMITS.faqs).map((f) => ({ q: str(f?.q, 160), a: text(f?.a, 600) })).filter((f) => f.q && f.a),
        agent: {
            name: str(src.agent?.name, 30),
            tone: oneOf(src.agent?.tone, TONES, 'warm'),
            formality: src.agent?.formality === 'tu' ? 'tu' : 'usted',
            goal: oneOf(src.agent?.goal, GOALS, 'book'),
            never: text(src.agent?.never, 400),
            escalate: text(src.agent?.escalate, 400),
        },
        contact_public: {
            phone: str(src.contact_public?.phone, 40),
            whatsapp: str(src.contact_public?.whatsapp, 40),
            email: EMAIL.test(str(src.contact_public?.email, 120)) ? str(src.contact_public?.email, 120) : '',
            website: str(src.contact_public?.website, 200),
            instagram: str(src.contact_public?.instagram, 80),
        },
        channels: { whatsapp: src.channels?.whatsapp === true, phone: src.channels?.phone === true },
        look: {
            palette: oneOf(src.look?.palette, LOOKS, 'auto'),
            template: oneOf(src.look?.template, STYLES, 'depth'),
            highlights: text(src.look?.highlights, 600),
        },
        owner: {
            name: str(src.owner?.name, 80),
            email: EMAIL.test(str(src.owner?.email, 120)) ? str(src.owner?.email, 120) : '',
            phone: str(src.owner?.phone, 40),
            role: str(src.owner?.role, 60),
        },
        consent: src.consent === true,
    };
    if (out.business.type !== 'other') out.business.type_other = '';
    return out;
}

// What a submission must have. Returns an error message, or '' when fine.
export function missingAnswers(a, { requireOwner = true } = {}) {
    const es = a.lang === 'es';
    if (!a.business.name) return es ? 'Falta el nombre del negocio.' : 'The business name is missing.';
    if (a.business.summary.length < 10) return es ? 'Describa el negocio en una o dos frases.' : 'Describe the business in a sentence or two.';
    if (requireOwner) {
        if (!a.owner.name) return es ? 'Falta su nombre.' : 'Your name is missing.';
        if (!a.owner.email && !a.owner.phone) return es ? 'Deje un correo o un teléfono para contactarle.' : 'Leave an email or a phone number so we can reach you.';
        if (!a.consent) return es ? 'Confirme que representa al negocio.' : 'Confirm that you represent the business.';
    }
    return '';
}

// ─── Composition ────────────────────────────────────────────────────────────

const L = {
    en: {
        about: 'ABOUT THE BUSINESS', services: 'SERVICES AND PRICES', hours: 'HOURS', contact: 'LOCATION AND CONTACT',
        policies: 'APPOINTMENTS AND POLICIES', faqs: 'FREQUENTLY ASKED QUESTIONS', why: 'WHY CUSTOMERS CHOOSE US', receptionist: 'HOW THE RECEPTIONIST WORKS',
        name: 'Name', type: 'Type of business', location: 'Location', served: 'Customers are served in',
        langs: { es: 'Spanish', en: 'English', both: 'Spanish and English' },
        pricing: 'About prices', closed: 'Closed', hoursNote: 'Notes about hours', timezone: 'Time zone',
        address: 'Address', directions: 'How to get here', phone: 'Phone', whatsapp: 'WhatsApp', email: 'Email', website: 'Website', instagram: 'Instagram',
        howBook: 'How customers book', cancellation: 'Cancellations', payments: 'Payment methods', prepare: 'Before the visit',
        q: 'Q', a: 'A', to: 'to', range: (a, b) => `${a} to ${b}`,
        agentName: (n) => `Your name is ${n}.`,
        tone: (t) => `Tone: ${t}.`,
        goal: {
            book: 'Main goal: book appointments.',
            answer: 'Main goal: answer questions clearly so customers know what to do next.',
            leads: 'Main goal: take the details of anyone interested so the team can call them back.',
            orders: 'Main goal: take orders and reservations.',
        },
        callback: 'When someone wants an appointment or a reservation, take their full name, phone number, the day and time they prefer and the reason, then tell them the team will confirm. Never say it is booked until the team confirms.',
        calendar: 'When someone wants an appointment, book it in the calendar when booking is available. If it is not, take their full name, phone number, preferred day and time and the reason, and say the team will confirm.',
        never: 'Never say or promise',
        escalate: 'Pass the customer to a person when',
        fallback: 'If a question is not answered in this knowledge base, say you will check with the team. Never guess prices, hours, availability or policies.',
    },
    es: {
        about: 'SOBRE EL NEGOCIO', services: 'SERVICIOS Y PRECIOS', hours: 'HORARIO', contact: 'UBICACIÓN Y CONTACTO',
        policies: 'CITAS Y POLÍTICAS', faqs: 'PREGUNTAS FRECUENTES', why: 'POR QUÉ NOS ELIGEN', receptionist: 'CÓMO TRABAJA LA RECEPCIONISTA',
        name: 'Nombre', type: 'Tipo de negocio', location: 'Ubicación', served: 'Se atiende en',
        langs: { es: 'español', en: 'inglés', both: 'español e inglés' },
        pricing: 'Sobre los precios', closed: 'Cerrado', hoursNote: 'Notas sobre el horario', timezone: 'Zona horaria',
        address: 'Dirección', directions: 'Cómo llegar', phone: 'Teléfono', whatsapp: 'WhatsApp', email: 'Correo', website: 'Sitio web', instagram: 'Instagram',
        howBook: 'Cómo agendan los clientes', cancellation: 'Cancelaciones', payments: 'Formas de pago', prepare: 'Antes de la visita',
        q: 'P', a: 'R', to: 'a', range: (a, b) => `${a} a ${b}`,
        agentName: (n) => `Te llamas ${n}.`,
        tone: (t) => `Tono: ${t}.`,
        goal: {
            book: 'Objetivo principal: agendar citas.',
            answer: 'Objetivo principal: resolver dudas con claridad para que el cliente sepa qué hacer después.',
            leads: 'Objetivo principal: tomar los datos de cada persona interesada para que el equipo le devuelva la llamada.',
            orders: 'Objetivo principal: tomar pedidos y reservaciones.',
        },
        callback: 'Cuando alguien quiera una cita o una reservación, toma su nombre completo, su teléfono, el día y la hora que prefiere y el motivo, y dile que el equipo le confirmará. Nunca digas que quedó agendada hasta que el equipo confirme.',
        calendar: 'Cuando alguien quiera una cita, agéndala en el calendario cuando la agenda esté disponible. Si no lo está, toma su nombre completo, su teléfono, el día y la hora que prefiere y el motivo, y dile que el equipo le confirmará.',
        never: 'Nunca digas ni prometas',
        escalate: 'Pasa al cliente con una persona cuando',
        fallback: 'Si una pregunta no está respondida en esta base de conocimiento, di que lo consultarás con el equipo. Nunca adivines precios, horarios, disponibilidad ni políticas.',
        usted: 'Trata a los clientes de "usted".',
        tu: 'Trata a los clientes de "tú".',
    },
};

const label = (list, id, lang) => list.find((o) => o.id === id)?.[lang] || '';

function formatTime(t, lang) {
    const [h, m] = t.split(':').map(Number);
    if (lang === 'es') return `${h}:${String(m).padStart(2, '0')}`;
    const suffix = h < 12 ? 'AM' : 'PM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

// "Monday to Friday: 9:00 AM to 6:00 PM", grouping days that share hours.
export function hoursLines(hours, lang) {
    const T = L[lang];
    const days = DAYS[lang];
    const key = (h) => (h.open ? `${h.from}-${h.to}` : 'closed');
    const groups = [];
    for (const h of hours) {
        const last = groups[groups.length - 1];
        if (last && last.key === key(h)) last.to = h.day;
        else groups.push({ key: key(h), from: h.day, to: h.day, h });
    }
    return groups.map((g) => {
        const last = lang === 'es' ? days[g.to].toLowerCase() : days[g.to];
        const span = g.from === g.to ? days[g.from] : `${days[g.from]} ${T.to} ${last}`;
        const value = g.h.open ? T.range(formatTime(g.h.from, lang), formatTime(g.h.to, lang)) : T.closed;
        return `${span}: ${value}`;
    });
}

function section(title, lines) {
    const body = lines.filter(Boolean);
    return body.length ? `${title}\n${body.join('\n')}` : '';
}

export function slugBase(name) {
    const s = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/g, '');
    return s || 'business';
}

// The agent's language follows the customers; "both" follows the language
// the owner filled the questionnaire in.
export function primaryLang(a) {
    return a.business.languages === 'both' ? a.lang : a.business.languages;
}

export function composeBusiness(a) {
    const lang = primaryLang(a);
    const T = L[lang];
    const name = a.business.name;
    const typeLabel = a.business.type === 'other' ? a.business.type_other : label(INDUSTRIES, a.business.type, lang);
    const agentName = a.agent.name;

    const description = [`${name}${typeLabel ? ` — ${typeLabel}` : ''}${a.business.city ? `, ${a.business.city}` : ''}.`, a.business.summary].filter(Boolean).join(' ');

    const greeting = lang === 'es'
        ? (a.agent.formality === 'tu'
            ? `Hola, gracias por comunicarte con ${name}.${agentName ? ` Soy ${agentName}.` : ''} ¿En qué te puedo ayudar?`
            : `Hola, gracias por comunicarse con ${name}.${agentName ? ` Soy ${agentName}.` : ''} ¿En qué le puedo ayudar?`)
        : `Hi, thanks for reaching out to ${name}.${agentName ? ` I'm ${agentName}.` : ''} How can I help you today?`;

    const c = a.contact_public;
    const bookingMethods = a.booking.methods.map((m) => label(BOOKING_METHODS, m, lang)).filter(Boolean);
    const payments = a.booking.payments.map((p) => label(PAYMENTS, p, lang)).filter(Boolean);
    const tone = TONES.find((t) => t.id === a.agent.tone)?.kb[lang];

    const kb = [
        section(T.about, [
            `${T.name}: ${name}`,
            typeLabel && `${T.type}: ${typeLabel}`,
            a.business.city && `${T.location}: ${a.business.city}`,
            a.business.summary,
            `${T.served}: ${T.langs[a.business.languages]}`,
        ]),
        section(T.services, [
            ...a.services.map((s) => `- ${s.name}${[s.price, s.duration].filter(Boolean).length ? `: ${[s.price, s.duration].filter(Boolean).join(' · ')}` : ''}${s.note ? `. ${s.note}` : ''}`),
            a.pricing_note && `${T.pricing}: ${a.pricing_note}`,
        ]),
        section(T.hours, [
            ...hoursLines(a.hours, lang).map((l) => `- ${l}`),
            a.hours_note && `${T.hoursNote}: ${a.hours_note}`,
            `${T.timezone}: ${a.timezone}`,
        ]),
        section(T.contact, [
            a.address && `- ${T.address}: ${a.address}`,
            a.directions && `- ${T.directions}: ${a.directions}`,
            c.phone && `- ${T.phone}: ${c.phone}`,
            c.whatsapp && `- ${T.whatsapp}: ${c.whatsapp}`,
            c.email && `- ${T.email}: ${c.email}`,
            c.website && `- ${T.website}: ${c.website}`,
            c.instagram && `- ${T.instagram}: ${c.instagram}`,
        ]),
        section(T.policies, [
            bookingMethods.length && `- ${T.howBook}: ${bookingMethods.join(', ')}`,
            a.booking.cancellation && `- ${T.cancellation}: ${a.booking.cancellation}`,
            payments.length && `- ${T.payments}: ${payments.join(', ')}`,
            a.booking.prepare && `- ${T.prepare}: ${a.booking.prepare}`,
        ]),
        section(T.faqs, a.faqs.map((f) => `${T.q}: ${f.q}\n${T.a}: ${f.a}`)),
        section(T.why, [a.look.highlights]),
        section(T.receptionist, [
            agentName && `- ${T.agentName(agentName)}`,
            tone && `- ${T.tone(tone)}`,
            lang === 'es' && `- ${a.agent.formality === 'tu' ? T.tu : T.usted}`,
            `- ${T.goal[a.agent.goal]}`,
            `- ${a.booking.mode === 'calendar' ? T.calendar : T.callback}`,
            a.agent.never && `- ${T.never}: ${a.agent.never}`,
            a.agent.escalate && `- ${T.escalate}: ${a.agent.escalate}`,
            `- ${T.fallback}`,
        ]),
    ].filter(Boolean).join('\n\n');

    // Notes for the site writer (lib/sites/writer.js reads them as owner notes).
    const goalLine = {
        book: 'Main goal of the site: get visitors to book an appointment through the voice assistant.',
        answer: 'Main goal of the site: answer visitors\' questions and invite them to visit or get in touch.',
        leads: 'Main goal of the site: get visitors to leave their details so the team can call them back.',
        orders: 'Main goal of the site: get visitors to place an order or make a reservation.',
    }[a.agent.goal];
    const writerNotes = [
        goalLine,
        tone && `Tone of voice: ${TONES.find((t) => t.id === a.agent.tone)?.kb.en}.`,
        agentName && `The voice assistant's name is ${agentName}. Use exactly this name for agent_name.`,
        lang === 'es' && `Address visitors as "${a.agent.formality === 'tu' ? 'tú' : 'usted'}".`,
        a.look.highlights && `What makes the business special, in the owner's words: ${a.look.highlights}`,
    ].filter(Boolean).join('\n');

    return {
        name,
        slugBase: slugBase(name),
        description,
        greeting,
        knowledge_base: kb.slice(0, 12000),
        language: lang === 'es' ? 'es-MX' : 'en-US',
        lang,
        timezone: a.timezone,
        phone_number: c.phone,
        whatsapp_display_number: (c.whatsapp || '').replace(/[^\d+]/g, ''),
        agent_name: agentName,
        writer_notes: writerNotes.slice(0, 1500),
        template: a.look.template,
        palette: a.look.palette,
        website: c.website,
    };
}

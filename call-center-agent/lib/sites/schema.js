// ═══════════════════════════════════════════════════════════════════════════
// SITE SCHEMA — what a generated "talking website" is made of
// ═══════════════════════════════════════════════════════════════════════════
// A site is a hand-built template (components/sites/*) filled from this
// content object. The AI only ever fills these fields; it never writes code.
// The same shape is used for the LLM's JSON output, the editor form, and the
// sanitizer that guards every save.
// ═══════════════════════════════════════════════════════════════════════════

// "depth": layered cut-out scene with scroll parallax (default for new sites).
// "clinic": the classic one-page layout.
// "cinema": full-screen cinematic scenes stacked on scroll, giant display type.
export const TEMPLATES = ['depth', 'clinic', 'cinema'];

// Display typeface of a Cinematic site (components/sites/cinemaFonts.js).
export const TYPEFACES = ['luxe', 'editorial', 'bold', 'soft'];
export function sanitizeTypeface(t) {
    return TYPEFACES.includes(t) ? t : 'luxe';
}
export const DEFAULT_TEMPLATE = 'depth';

export function sanitizeTemplate(t) {
    return TEMPLATES.includes(t) ? t : DEFAULT_TEMPLATE;
}

export const PALETTES = {
    sage: { accent: '#2F6B4F', accentSoft: '#E4EFE8', ink: '#16211B', muted: '#5B6B61', bg: '#FBFAF7', surface: '#FFFFFF', line: '#E6E3DC' },
    ocean: { accent: '#1F5FA8', accentSoft: '#E3EDF8', ink: '#111A26', muted: '#58667A', bg: '#F8FAFC', surface: '#FFFFFF', line: '#E2E8F0' },
    clay: { accent: '#A8512F', accentSoft: '#F6E8E1', ink: '#241712', muted: '#6E5A51', bg: '#FCF9F6', surface: '#FFFFFF', line: '#EBE2DA' },
    plum: { accent: '#6D3FB8', accentSoft: '#EEE7FA', ink: '#1C1626', muted: '#625A70', bg: '#FAF9FC', surface: '#FFFFFF', line: '#E7E3EE' },
    slate: { accent: '#2B3440', accentSoft: '#E9ECEF', ink: '#14181D', muted: '#5D6670', bg: '#F9F9F8', surface: '#FFFFFF', line: '#E4E4E1' },
};

// Every photo a site can have. `cutout` slots are single objects rendered on
// a flat green background and keyed out to a transparent image; `templates`
// says which templates use the slot. Aspect ratios are ones Google Flow offers
// (16:9, 4:3, 1:1 and portrait), so both renderers can make them.
export const IMAGE_SLOTS = {
    hero: { aspect: '16:9', label: 'Hero', templates: ['clinic'] },
    scene: { aspect: '16:9', label: 'Background scene', templates: ['depth'] },
    subject: { aspect: '1:1', label: 'Main object', cutout: true, templates: ['depth'] },
    prop1: { aspect: '1:1', label: 'Floating object 1', cutout: true, templates: ['depth'] },
    prop2: { aspect: '1:1', label: 'Floating object 2', cutout: true, templates: ['depth'] },
    prop3: { aspect: '1:1', label: 'Floating object 3', cutout: true, templates: ['depth'] },
    about: { aspect: '4:3', label: 'About', templates: ['clinic', 'depth'] },
    services: { aspect: '4:3', label: 'Services', templates: ['clinic'] },
    // Cinematic: four frames of one continuous story, each a full-screen scene.
    cine1: { aspect: '16:9', label: 'Scene 1 · Opening', templates: ['cinema'] },
    cine2: { aspect: '16:9', label: 'Scene 2 · The craft', templates: ['cinema'] },
    cine3: { aspect: '16:9', label: 'Scene 3 · The details', templates: ['cinema'] },
    cine4: { aspect: '16:9', label: 'Scene 4 · The welcome', templates: ['cinema'] },
};

export function slotsFor(template) {
    const t = sanitizeTemplate(template);
    return Object.keys(IMAGE_SLOTS).filter((s) => IMAGE_SLOTS[s].templates.includes(t));
}

const LIMITS = {
    brand_name: 80, tagline: 140,
    // Depth template: the giant word the main object stands in front of.
    big_word: 14,
    hero_kicker: 60, hero_headline: 90, hero_lede: 280, cta_label: 40,
    services_heading: 80, services_intro: 280,
    about_heading: 80, about_body: 900,
    visit_heading: 80, address: 200, phone: 40, email: 120,
    cta_heading: 90, cta_body: 280,
    agent_name: 30, agent_nudge: 120,
};

const LISTS = {
    services: { max: 8, fields: { name: 80, description: 240 } },
    highlights: { max: 4, fields: { title: 80, body: 240 } },
    hours: { max: 8, fields: { days: 60, hours: 60 } },
    faqs: { max: 8, fields: { q: 160, a: 500 } },
};

export function emptyContent() {
    const c = {};
    for (const k of Object.keys(LIMITS)) c[k] = '';
    for (const k of Object.keys(LISTS)) c[k] = [];
    return c;
}

function clean(value, max) {
    if (value === undefined || value === null) return '';
    return String(value).replace(/\s+/g, ' ').trim().slice(0, max);
}

// Keeps only known fields, trims and length-limits every string, and caps
// list sizes. Anything else in the input is dropped.
export function sanitizeContent(input) {
    const src = input && typeof input === 'object' ? input : {};
    const out = emptyContent();
    for (const [k, max] of Object.entries(LIMITS)) out[k] = clean(src[k], max);
    // Long-form body keeps paragraph breaks.
    if (typeof src.about_body === 'string') {
        out.about_body = src.about_body.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMITS.about_body);
    }
    for (const [k, spec] of Object.entries(LISTS)) {
        const arr = Array.isArray(src[k]) ? src[k] : [];
        out[k] = arr.slice(0, spec.max).map((item) => {
            const row = {};
            for (const [f, max] of Object.entries(spec.fields)) row[f] = clean(item?.[f], max);
            return row;
        }).filter((row) => Object.values(row).some(Boolean));
    }
    return out;
}

export function sanitizePalette(p) {
    return Object.prototype.hasOwnProperty.call(PALETTES, p) ? p : 'sage';
}

export function sanitizeLang(l) {
    return String(l || '').toLowerCase().startsWith('es') ? 'es' : 'en';
}

// JSON Schema handed to the writer model (responseJsonSchema).
export function writerJsonSchema() {
    const str = { type: 'string' };
    const list = (fields) => ({
        type: 'array',
        items: { type: 'object', properties: Object.fromEntries(Object.keys(fields).map((f) => [f, str])), required: Object.keys(fields) },
    });
    const contentProps = {};
    for (const k of Object.keys(LIMITS)) contentProps[k] = str;
    for (const [k, spec] of Object.entries(LISTS)) contentProps[k] = list(spec.fields);
    return {
        type: 'object',
        properties: {
            content: { type: 'object', properties: contentProps, required: Object.keys(contentProps) },
            palette: { type: 'string', enum: Object.keys(PALETTES) },
            image_prompts: {
                type: 'object',
                properties: Object.fromEntries(Object.keys(IMAGE_SLOTS).map((s) => [s, str])),
                required: Object.keys(IMAGE_SLOTS),
            },
            knowledge_summary: str,
            warnings: { type: 'array', items: str },
            typeface: { type: 'string', enum: TYPEFACES },
        },
        required: ['content', 'palette', 'image_prompts', 'knowledge_summary', 'warnings', 'typeface'],
    };
}

export const LABELS = {
    en: {
        services: 'Services', about: 'About', visit: 'Visit', faq: 'FAQ', call: 'Call', talk: 'Talk to us',
        hours: 'Hours', address: 'Address', phone: 'Phone', email: 'Email', directions: 'Get directions',
        faqHeading: 'Questions, answered', talkTo: (n) => `Talk to ${n}`, close: 'Close',
        nudgeDefault: (n) => `Hi, I'm ${n}. Can I help you book a visit?`, dismiss: 'Dismiss',
        assistant: 'Assistant', rights: 'All rights reserved.', whatsapp: 'WhatsApp', whatsappText: 'Hi! I found you through your website.', voiceNote: 'Voice assistant. Your microphone is used only while you talk.',
        scroll: 'Scroll', story: 'Story', concierge: 'Concierge', askAnything: 'Ask anything: prices, hours, availability.', tapToTalk: 'Tap to talk', open: 'Open',
        // Pages, menu and languages
        menu: 'Menu', closeMenu: 'Close menu', openPage: 'Open', home: 'Home', explore: 'Explore',
        next: 'Next', langName: { es: 'Español', en: 'English' }, language: 'Language', back: 'Back',
        // Blocks
        start: 'Start', pause: 'Pause', resume: 'Continue', reset: 'Reset', done: 'Done', seconds: 'seconds',
        secondsLeft: (n) => `${n} seconds left.`, chime: 'Soft chime at the end', startAgain: 'Start again',
        inhale: 'Breathe in', hold: 'Hold', exhale: 'Breathe out', ready: 'When you are ready', startBreathing: 'Start breathing', stop: 'Stop',
        cycles: (n) => `Cycles completed: ${n}`,
        stage: 'Stage', tipsHeading: 'What usually helps', critical: 'Critical', urgent: 'Urgent', info: 'Good to know', signs: 'Signs', whatToDo: 'What to do', callNow: (n) => `Call ${n}`,
        playVideo: 'Play video', all: 'All',
        begin: 'Begin', allScenarios: 'All situations', why: 'Why this happens', stepOf: (i, n) => `Step ${i} of ${n}`,
        best: 'The best response', mistake: 'Well meant, but it doesn’t help', harmful: 'This makes it worse', bestWas: 'The best response was',
        continue: 'Continue', seeEnding: 'See how it ends', lesson: 'Remember', tryAgain: 'Try again', another: 'Another situation',
        score: (b, n) => `${b} of ${n} best responses`,
        optional: '(optional)', sending: 'Sending…', sendAnother: 'Send another message', choose: 'Choose…',
    },
    es: {
        services: 'Servicios', about: 'Nosotros', visit: 'Visítanos', faq: 'Preguntas', call: 'Llamar', talk: 'Habla con nosotros',
        hours: 'Horario', address: 'Dirección', phone: 'Teléfono', email: 'Correo', directions: 'Cómo llegar',
        faqHeading: 'Preguntas frecuentes', talkTo: (n) => `Habla con ${n}`, close: 'Cerrar',
        nudgeDefault: (n) => `Hola, soy ${n}. ¿Te ayudo a agendar una cita?`, dismiss: 'Descartar',
        assistant: 'Asistente', rights: 'Todos los derechos reservados.', whatsapp: 'WhatsApp', whatsappText: 'Hola, los encontré en su sitio web.', voiceNote: 'Asistente de voz. Tu micrófono solo se usa mientras hablas.',
        scroll: 'Desliza', story: 'Historia', concierge: 'Recepción', askAnything: 'Pregunta lo que quieras: precios, horarios, disponibilidad.', tapToTalk: 'Toca para hablar', open: 'Abierto',
        // Páginas, menú e idiomas
        menu: 'Menú', closeMenu: 'Cerrar menú', openPage: 'Ver', home: 'Inicio', explore: 'Explora',
        next: 'Siguiente', langName: { es: 'Español', en: 'English' }, language: 'Idioma', back: 'Volver',
        // Bloques
        start: 'Iniciar', pause: 'Pausar', resume: 'Continuar', reset: 'Reiniciar', done: 'Listo', seconds: 'segundos',
        secondsLeft: (n) => `Quedan ${n} segundos.`, chime: 'Sonido suave al terminar', startAgain: 'Empezar de nuevo',
        inhale: 'Inhala', hold: 'Sostén', exhale: 'Exhala', ready: 'Cuando quiera', startBreathing: 'Empezar a respirar', stop: 'Detener',
        cycles: (n) => `Ciclos completados: ${n}`,
        stage: 'Etapa', tipsHeading: 'Lo que suele ayudar', critical: 'Crítico', urgent: 'Urgente', info: 'Para saber', signs: 'Señales', whatToDo: 'Qué hacer', callNow: (n) => `Llamar al ${n}`,
        playVideo: 'Reproducir video', all: 'Todos',
        begin: 'Comenzar', allScenarios: 'Todas las situaciones', why: 'Por qué pasa', stepOf: (i, n) => `Paso ${i} de ${n}`,
        best: 'La mejor respuesta', mistake: 'Con buena intención, pero no ayuda', harmful: 'Esto lo empeora', bestWas: 'La mejor respuesta era',
        continue: 'Continuar', seeEnding: 'Ver cómo termina', lesson: 'Para recordar', tryAgain: 'Intentar de nuevo', another: 'Otra situación',
        score: (b, n) => `${b} de ${n} mejores respuestas`,
        optional: '(opcional)', sending: 'Enviando…', sendAnother: 'Enviar otro mensaje', choose: 'Elija…',
    },
};

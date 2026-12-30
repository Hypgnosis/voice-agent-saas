// ═══════════════════════════════════════════════════════════════════════════
// QUESTIONNAIRE OPTIONS — the choices in the "New business" questionnaire,
// shared by the form (components/onboarding) and the server that turns the
// answers into an agent (lib/onboarding/answers.js). Plain data, safe to
// import on either side. Every label exists in English and Spanish.
// ═══════════════════════════════════════════════════════════════════════════

// Business types. `services` are placeholder examples; `faqs` are questions
// customers of that kind of business really ask, offered as starting points.
export const INDUSTRIES = [
    {
        id: 'dental', en: 'Dental clinic', es: 'Clínica dental',
        services: { en: ['Cleaning', 'Whitening', 'Check-up'], es: ['Limpieza', 'Blanqueamiento', 'Revisión'] },
        faqs: {
            en: ['Do you accept dental insurance?', 'Do you see children?', 'Do you take emergencies?', 'Is the first visit free?'],
            es: ['¿Aceptan seguro dental?', '¿Atienden a niños?', '¿Atienden urgencias?', '¿La primera consulta tiene costo?'],
        },
    },
    {
        id: 'medical', en: 'Medical practice', es: 'Consultorio médico',
        services: { en: ['General consultation', 'Follow-up visit', 'Lab results review'], es: ['Consulta general', 'Consulta de seguimiento', 'Revisión de estudios'] },
        faqs: {
            en: ['Do you accept insurance?', 'Do you offer video consultations?', 'How much is a consultation?', 'Do I need to bring anything?'],
            es: ['¿Aceptan seguro de gastos médicos?', '¿Dan consulta en línea?', '¿Cuánto cuesta la consulta?', '¿Qué debo llevar a la cita?'],
        },
    },
    {
        id: 'beauty', en: 'Salon, spa or barber', es: 'Salón, spa o barbería',
        services: { en: ['Haircut', 'Manicure', 'Facial'], es: ['Corte de cabello', 'Manicura', 'Facial'] },
        faqs: {
            en: ['Do you take walk-ins?', 'How long does a session take?', 'Do you sell gift cards?', 'Which brands do you use?'],
            es: ['¿Atienden sin cita?', '¿Cuánto dura una sesión?', '¿Tienen tarjetas de regalo?', '¿Qué marcas usan?'],
        },
    },
    {
        id: 'restaurant', en: 'Restaurant or café', es: 'Restaurante o café',
        services: { en: ['Breakfast', 'Lunch menu', 'Private events'], es: ['Desayunos', 'Menú del día', 'Eventos privados'] },
        faqs: {
            en: ['Do you take reservations?', 'Do you deliver?', 'Do you have vegetarian options?', 'Is there parking?'],
            es: ['¿Aceptan reservaciones?', '¿Tienen servicio a domicilio?', '¿Tienen opciones vegetarianas?', '¿Hay estacionamiento?'],
        },
    },
    {
        id: 'fitness', en: 'Gym or studio', es: 'Gimnasio o estudio',
        services: { en: ['Monthly membership', 'Personal training', 'Group classes'], es: ['Mensualidad', 'Entrenamiento personal', 'Clases grupales'] },
        faqs: {
            en: ['Is there a free trial class?', 'What is the class schedule?', 'Do you have showers?', 'Can I freeze my membership?'],
            es: ['¿Tienen clase muestra gratis?', '¿Cuál es el horario de clases?', '¿Tienen regaderas?', '¿Puedo congelar mi membresía?'],
        },
    },
    {
        id: 'legal', en: 'Law or accounting office', es: 'Despacho legal o contable',
        services: { en: ['First consultation', 'Contracts', 'Tax filing'], es: ['Primera consulta', 'Contratos', 'Declaraciones de impuestos'] },
        faqs: {
            en: ['Is the first consultation free?', 'Which areas do you handle?', 'Can we meet online?', 'How do you charge?'],
            es: ['¿La primera consulta es gratis?', '¿Qué áreas manejan?', '¿Podemos reunirnos en línea?', '¿Cómo cobran sus servicios?'],
        },
    },
    {
        id: 'realestate', en: 'Real estate', es: 'Inmobiliaria',
        services: { en: ['Homes for sale', 'Rentals', 'Property valuation'], es: ['Casas en venta', 'Rentas', 'Avalúos'] },
        faqs: {
            en: ['Which areas do you cover?', 'Can I schedule a viewing?', 'Do you help with financing?', 'What are your fees to sell?'],
            es: ['¿En qué zonas trabajan?', '¿Puedo agendar una visita?', '¿Ayudan con el crédito?', '¿Cuánto cobran por vender?'],
        },
    },
    {
        id: 'home', en: 'Home services', es: 'Servicios para el hogar',
        services: { en: ['Repairs', 'Installation', 'Maintenance'], es: ['Reparaciones', 'Instalación', 'Mantenimiento'] },
        faqs: {
            en: ['Which areas do you serve?', 'Is the quote free?', 'Do you offer a warranty?', 'Do you take emergencies?'],
            es: ['¿Qué zonas cubren?', '¿La cotización es gratis?', '¿Dan garantía?', '¿Atienden urgencias?'],
        },
    },
    {
        id: 'auto', en: 'Auto shop', es: 'Taller mecánico',
        services: { en: ['Oil change', 'Brakes', 'Diagnostics'], es: ['Cambio de aceite', 'Frenos', 'Diagnóstico'] },
        faqs: {
            en: ['How long does a service take?', 'Is the diagnosis free?', 'Do you have a warranty?', 'Can I wait while you work?'],
            es: ['¿Cuánto tarda un servicio?', '¿El diagnóstico tiene costo?', '¿Dan garantía?', '¿Puedo esperar mientras trabajan?'],
        },
    },
    {
        id: 'vet', en: 'Veterinary clinic', es: 'Veterinaria',
        services: { en: ['Consultation', 'Vaccines', 'Grooming'], es: ['Consulta', 'Vacunas', 'Estética canina'] },
        faqs: {
            en: ['Do you take emergencies?', 'Do you treat cats and exotic pets?', 'Do you do home visits?', 'How much are vaccines?'],
            es: ['¿Atienden urgencias?', '¿Atienden gatos y animales exóticos?', '¿Hacen visitas a domicilio?', '¿Cuánto cuestan las vacunas?'],
        },
    },
    {
        id: 'other', en: 'Something else', es: 'Otro',
        services: { en: ['Main service', 'Second service', 'Third service'], es: ['Servicio principal', 'Segundo servicio', 'Tercer servicio'] },
        faqs: {
            en: ['How much does it cost?', 'Where are you located?', 'Do I need an appointment?'],
            es: ['¿Cuánto cuesta?', '¿Dónde están ubicados?', '¿Necesito cita?'],
        },
    },
];

export const industryById = (id) => INDUSTRIES.find((i) => i.id === id) || null;

// Monday first, the way businesses write their hours.
export const DAYS = {
    en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    es: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
};
export const DAYS_SHORT = {
    en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
};

export const DEFAULT_HOURS = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    open: day < 6,
    from: '09:00',
    to: day === 5 ? '14:00' : '18:00',
}));

export const CUSTOMER_LANGUAGES = [
    { id: 'es', en: 'Spanish', es: 'Español' },
    { id: 'en', en: 'English', es: 'Inglés' },
    { id: 'both', en: 'Both', es: 'Los dos' },
];

export const BOOKING_METHODS = [
    { id: 'phone', en: 'Phone call', es: 'Llamada' },
    { id: 'whatsapp', en: 'WhatsApp', es: 'WhatsApp' },
    { id: 'walkin', en: 'Walk-in', es: 'Llegando sin cita' },
    { id: 'online', en: 'Online', es: 'En línea' },
    { id: 'none', en: 'No appointment needed', es: 'No se necesita cita' },
];

export const BOOKING_MODES = [
    {
        id: 'callback',
        en: 'Take their details, and we confirm',
        es: 'Tomar sus datos, y nosotros confirmamos',
        hint: { en: 'Name, phone, preferred day and time. Works from day one.', es: 'Nombre, teléfono, día y hora que prefiere. Funciona desde el primer día.' },
    },
    {
        id: 'calendar',
        en: 'Book straight into our calendar',
        es: 'Agendar directo en nuestro calendario',
        hint: { en: 'We connect your calendar during setup.', es: 'Conectamos su calendario durante la configuración.' },
    },
];

export const PAYMENTS = [
    { id: 'cash', en: 'Cash', es: 'Efectivo' },
    { id: 'card', en: 'Card', es: 'Tarjeta' },
    { id: 'transfer', en: 'Bank transfer', es: 'Transferencia' },
    { id: 'installments', en: 'Monthly installments', es: 'Meses sin intereses' },
    { id: 'insurance', en: 'Insurance', es: 'Seguro' },
];

export const TONES = [
    { id: 'warm', en: 'Warm and friendly', es: 'Cálido y amable', kb: { en: 'warm and friendly, like a trusted person at the front desk', es: 'cálido y amable, como una persona de confianza en la recepción' } },
    { id: 'professional', en: 'Professional and polished', es: 'Profesional y formal', kb: { en: 'professional and polished', es: 'profesional y formal' } },
    { id: 'upbeat', en: 'Upbeat and energetic', es: 'Alegre y con energía', kb: { en: 'upbeat and energetic', es: 'alegre y con energía' } },
    { id: 'calm', en: 'Calm and reassuring', es: 'Tranquilo y que dé confianza', kb: { en: 'calm and reassuring', es: 'tranquilo y que transmite confianza' } },
];

export const GOALS = [
    { id: 'book', en: 'Book appointments', es: 'Agendar citas' },
    { id: 'answer', en: 'Answer questions', es: 'Resolver dudas' },
    { id: 'leads', en: 'Take details so we call back', es: 'Tomar datos para devolver la llamada' },
    { id: 'orders', en: 'Take orders or reservations', es: 'Tomar pedidos o reservaciones' },
];

// Site looks. Ids match lib/sites/schema.js PALETTES; 'auto' lets the writer pick.
export const LOOKS = [
    { id: 'auto', en: 'Choose for me', es: 'Elíjanlo por mí', swatch: ['#ececf2', '#70707f'] },
    { id: 'sage', en: 'Sage', es: 'Salvia', swatch: ['#2F6B4F', '#E4EFE8'] },
    { id: 'ocean', en: 'Ocean', es: 'Océano', swatch: ['#1F5FA8', '#E3EDF8'] },
    { id: 'clay', en: 'Clay', es: 'Barro', swatch: ['#A8512F', '#F6E8E1'] },
    { id: 'plum', en: 'Plum', es: 'Ciruela', swatch: ['#6D3FB8', '#EEE7FA'] },
    { id: 'slate', en: 'Slate', es: 'Pizarra', swatch: ['#2B3440', '#E9ECEF'] },
];

export const STYLES = [
    { id: 'cinema', en: 'Cinematic', es: 'Cinemático', hint: { en: 'Full-screen scenes like a short film, with giant type.', es: 'Escenas a pantalla completa, como una película, con letras gigantes.' } },
    { id: 'depth', en: 'Layered 3D', es: 'Capas en 3D', hint: { en: 'Objects float over a scene as visitors scroll.', es: 'Objetos que flotan sobre una escena al hacer scroll.' } },
    { id: 'clinic', en: 'Classic', es: 'Clásico', hint: { en: 'A calm, simple page with a large photo.', es: 'Una página sencilla y tranquila con una foto grande.' } },
];

export const TIMEZONE_CHOICES = [
    ['America/Merida', 'Mérida'],
    ['America/Cancun', 'Cancún'],
    ['America/Mexico_City', 'Ciudad de México'],
    ['America/Monterrey', 'Monterrey'],
    ['America/Tijuana', 'Tijuana'],
    ['America/Bogota', 'Bogotá'],
    ['America/New_York', 'New York (ET)'],
    ['America/Chicago', 'Chicago (CT)'],
    ['America/Denver', 'Denver (MT)'],
    ['America/Los_Angeles', 'Los Angeles (PT)'],
];

export const LIMITS = {
    services: 12,
    faqs: 10,
};

// The empty answer sheet. The form and the server both start from this.
export function emptyAnswers(lang = 'en') {
    return {
        lang: lang === 'es' ? 'es' : 'en',
        business: { name: '', type: '', type_other: '', city: '', summary: '', languages: lang === 'es' ? 'es' : 'en' },
        services: [{ name: '', price: '', duration: '', note: '' }, { name: '', price: '', duration: '', note: '' }, { name: '', price: '', duration: '', note: '' }],
        pricing_note: '',
        hours: DEFAULT_HOURS.map((h) => ({ ...h })),
        hours_note: '',
        address: '',
        directions: '',
        timezone: 'America/Merida',
        booking: { methods: [], mode: 'callback', cancellation: '', payments: [], prepare: '' },
        faqs: [],
        agent: { name: '', tone: 'warm', formality: 'usted', goal: 'book', never: '', escalate: '' },
        contact_public: { phone: '', whatsapp: '', email: '', website: '', instagram: '' },
        channels: { whatsapp: true, phone: false },
        look: { palette: 'auto', template: 'depth', highlights: '' },
        owner: { name: '', email: '', phone: '', role: '' },
        consent: false,
    };
}

import Landing from '@/components/landing/Landing';

export const metadata = {
  title: 'Reysponde · La recepción que nunca duerme',
  description: 'Una recepcionista con IA que contesta WhatsApp y su sitio web en español e inglés, y agenda la cita.',
  alternates: { languages: { en: '/', es: '/es' } },
};

export default function HomeEs() {
  return <Landing lang="es" />;
}

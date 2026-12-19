import Landing from '@/components/landing/Landing';

export const metadata = {
  title: 'Reysponde · The front desk that never sleeps',
  description: 'An AI receptionist that answers WhatsApp and your website in English and Spanish, and books the appointment.',
  alternates: { languages: { en: '/', es: '/es' } },
};

export default function Home() {
  return <Landing lang="en" />;
}

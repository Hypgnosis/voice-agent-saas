import StartFlow from '@/components/onboarding/StartFlow';

// The new-business questionnaire, opened from a link an admin shared.
export const metadata = {
    title: 'Set up your receptionist',
    robots: { index: false, follow: false },
};

export default async function StartPage({ params }) {
    const { token } = await params;
    return <StartFlow token={token} />;
}

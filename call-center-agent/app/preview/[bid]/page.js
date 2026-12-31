import { notFound } from 'next/navigation';
import PreviewView, { loadDraft } from '@/components/sites/PreviewView';

// Private preview of a site draft, for the owner to see (and share) before
// it's published. Only someone holding the link's key can open it, and it's
// never indexed. The voice assistant on it is the business's real agent.
// ?lang= shows the other language of a bilingual site.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Website preview', robots: { index: false, follow: false } };

export default async function PreviewPage({ params, searchParams }) {
    const { bid } = await params;
    const { k, lang } = await searchParams;
    const found = await loadDraft(bid, String(k || ''));
    if (!found) notFound();
    return <PreviewView bid={bid} k={String(k)} lang={lang} found={found} />;
}

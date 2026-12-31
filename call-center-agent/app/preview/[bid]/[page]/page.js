import { notFound } from 'next/navigation';
import PreviewView, { loadDraft } from '@/components/sites/PreviewView';

// A chapter page of a site draft (/preview/bid/page?k=key).
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Website preview', robots: { index: false, follow: false } };

export default async function PreviewChapterPage({ params, searchParams }) {
    const { bid, page } = await params;
    const { k, lang } = await searchParams;
    const found = await loadDraft(bid, String(k || ''));
    if (!found) notFound();
    return <PreviewView bid={bid} k={String(k)} lang={lang} page={page} found={found} />;
}

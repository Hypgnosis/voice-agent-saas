import { notFound } from 'next/navigation';
import ClinicTemplate from '@/components/sites/ClinicTemplate';
import { getPublishedSiteBySlug } from '@/lib/sites/store';

// Public "talking website" for a business. Only published sites render;
// drafts are visible only in the owner's editor.
export const revalidate = 60;

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const found = await getPublishedSiteBySlug(slug).catch(() => null);
    if (!found) return { title: 'Not found', robots: { index: false } };
    const c = found.site.content || {};
    const title = [c.brand_name || found.business.name, c.hero_headline].filter(Boolean).join(' | ');
    return {
        title,
        description: c.hero_lede || c.tagline || '',
        openGraph: { title, description: c.hero_lede || '' },
    };
}

export default async function TalkingSitePage({ params }) {
    const { slug } = await params;
    const found = await getPublishedSiteBySlug(slug);
    if (!found) notFound();
    return <ClinicTemplate site={found.site} slug={found.business.slug} whatsapp={found.business.whatsapp_display_number || ''} />;
}

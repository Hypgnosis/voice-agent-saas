import { notFound } from 'next/navigation';
import SiteRenderer from '@/components/sites/SiteRenderer';
import { getPublishedSiteBySlug } from '@/lib/sites/store';
import { localizeSite } from '@/lib/sites/pages';
import { siteMetadata } from '@/lib/sites/siteMeta';

// Public "talking website" for a business. Only published sites render;
// drafts are visible only in the owner's editor. ?lang= picks the language
// of a bilingual site (the voice assistant follows it).
export const revalidate = 60;

export async function generateMetadata({ params, searchParams }) {
    const { slug } = await params;
    const { lang } = await searchParams;
    const found = await getPublishedSiteBySlug(slug).catch(() => null);
    if (!found) return { title: 'Not found', robots: { index: false } };
    return siteMetadata(found, String(lang || ''));
}

export default async function TalkingSitePage({ params, searchParams }) {
    const { slug } = await params;
    const { lang } = await searchParams;
    const found = await getPublishedSiteBySlug(slug);
    if (!found) notFound();
    const site = localizeSite(found.site, String(lang || ''));
    const links = { base: `/s/${found.business.slug}`, primary: site.primary_lang };
    return <SiteRenderer site={site} slug={found.business.slug} whatsapp={found.business.whatsapp_display_number || ''} links={links} />;
}

import { notFound } from 'next/navigation';
import SiteRenderer from '@/components/sites/SiteRenderer';
import { getPublishedSiteBySlug } from '@/lib/sites/store';
import { localizeSite } from '@/lib/sites/pages';
import { siteMetadata } from '@/lib/sites/siteMeta';

// A chapter page of a published Cinematic site (/s/slug/page).
export const revalidate = 60;

export async function generateMetadata({ params, searchParams }) {
    const { slug, page } = await params;
    const { lang } = await searchParams;
    const found = await getPublishedSiteBySlug(slug).catch(() => null);
    if (!found || !found.site.pages?.some((p) => p.slug === page)) return { title: 'Not found', robots: { index: false } };
    return siteMetadata(found, String(lang || ''), page);
}

export default async function TalkingSitePage({ params, searchParams }) {
    const { slug, page } = await params;
    const { lang } = await searchParams;
    const found = await getPublishedSiteBySlug(slug);
    if (!found || found.site.template !== 'cinema') notFound();
    const site = localizeSite(found.site, String(lang || ''));
    if (!site.pages.some((p) => p.slug === page)) notFound();
    const links = { base: `/s/${found.business.slug}`, primary: site.primary_lang };
    return <SiteRenderer site={site} slug={found.business.slug} whatsapp={found.business.whatsapp_display_number || ''} links={links} page={page} />;
}

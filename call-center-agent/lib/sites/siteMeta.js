// Metadata of a published site's page: title, description, and the
// addresses of its other languages (hreflang).
import { localizeSite, siteLangs, siteLogo } from '@/lib/sites/pages';

export function siteMetadata(found, lang, pageSlug = '') {
    const site = localizeSite(found.site, lang);
    const c = site.content || {};
    const pg = pageSlug ? site.pages.find((x) => x.slug === pageSlug) : null;
    const brand = c.brand_name || found.business.name;
    const title = pg ? [pg.title, brand].filter(Boolean).join(' | ') : [brand, c.hero_headline].filter(Boolean).join(' | ');
    const description = pg ? pg.intro || c.hero_lede || '' : c.hero_lede || c.tagline || '';
    const path = `/s/${found.business.slug}${pageSlug ? `/${pageSlug}` : ''}`;
    const langs = siteLangs(found.site);
    const languages = langs.length > 1
        ? Object.fromEntries(langs.map((l, i) => [l, i === 0 ? path : `${path}?lang=${l}`]))
        : undefined;
    const logo = siteLogo(found.site);
    return {
        title,
        description,
        openGraph: { title, description },
        alternates: languages ? { languages } : undefined,
        // The business's logo is the browser-tab icon of its site.
        icons: logo ? { icon: logo, apple: logo } : undefined,
    };
}


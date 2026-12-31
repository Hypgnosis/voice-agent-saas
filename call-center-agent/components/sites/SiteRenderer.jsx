// Picks the template a site uses. "depth" = layered parallax hero on top of
// the classic sections; "cinema" = full-screen cinematic scenes; anything
// else = the classic layout.

import ClinicTemplate, { telHref, waHref } from '@/components/sites/ClinicTemplate';
import DepthHero from '@/components/sites/DepthHero';
import CinemaTemplate from '@/components/sites/CinemaTemplate';
import { PALETTES, LABELS } from '@/lib/sites/schema';

// links / page: chapter pages and languages, which only Cinematic draws.
export default function SiteRenderer({ site, slug, whatsapp = '', preview = false, links = null, page = '' }) {
    if (site?.template === 'cinema') {
        return <CinemaTemplate site={site} slug={slug} whatsapp={whatsapp} preview={preview} links={links} page={page} />;
    }
    if (site?.template !== 'depth') {
        return <ClinicTemplate site={site} slug={slug} whatsapp={whatsapp} preview={preview} />;
    }
    const lang = site.lang === 'es' ? 'es' : 'en';
    const c = site.content || {};
    const hero = (
        <DepthHero
            content={c}
            images={site.images || {}}
            lang={lang}
            tel={telHref(c.phone)}
            wa={waHref(whatsapp, LABELS[lang].whatsappText)}
            preview={preview}
            palette={PALETTES[site.palette] || PALETTES.sage}
        />
    );
    return <ClinicTemplate site={site} slug={slug} whatsapp={whatsapp} preview={preview} hero={hero} motion />;
}

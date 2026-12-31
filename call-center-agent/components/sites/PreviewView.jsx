// Server side of the private site preview (/preview/[bid] and its chapter
// pages): loads the draft if the key matches, and draws it in the language
// asked for, under the preview banner.
import { notFound } from 'next/navigation';
import SiteRenderer from '@/components/sites/SiteRenderer';
import PreviewBanner, { PreviewEmpty } from '@/components/onboarding/PreviewBanner';
import { adminDb } from '@/lib/firebase/admin';
import { newSite } from '@/lib/sites/store';
import { localizeSite } from '@/lib/sites/pages';
import { BID_RE, sameKey } from '@/lib/onboarding/create';

export async function loadDraft(bid, key) {
    if (!adminDb || !BID_RE.test(bid || '') || !key) return null;
    const [biz, site] = await Promise.all([
        adminDb.collection('businesses').doc(bid).get(),
        adminDb.collection('sites').doc(bid).get(),
    ]);
    if (!biz.exists || !site.exists || biz.data().active === false) return null;
    if (!sameKey(key, site.data().preview_key)) return null;
    const business = { id: biz.id, ...biz.data() };
    return { business, site: { ...newSite(business), ...site.data() } };
}

export default function PreviewView({ bid, k, lang, page = '', found }) {
    const { business } = found;
    const site = localizeSite(found.site, String(lang || ''));
    if (page && (site.template !== 'cinema' || !site.pages.some((p) => p.slug === page))) notFound();
    const pending = Object.values(site.image_jobs || {}).filter((j) => j?.status === 'queued' || j?.status === 'working').length;
    const links = { base: `/preview/${bid}`, key: k, primary: site.primary_lang };
    return (
        <>
            <PreviewBanner lang={site.lang} published={site.published === true} ready={Boolean(site.content?.hero_headline)} pendingPhotos={pending} liveHref={`/s/${business.slug}`} />
            {site.content?.hero_headline
                ? <SiteRenderer site={site} slug={business.slug} whatsapp={business.whatsapp_display_number || ''} links={links} page={page} />
                : <PreviewEmpty lang={site.lang} name={business.name} />}
        </>
    );
}


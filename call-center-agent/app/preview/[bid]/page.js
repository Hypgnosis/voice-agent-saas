import { notFound } from 'next/navigation';
import SiteRenderer from '@/components/sites/SiteRenderer';
import PreviewBanner, { PreviewEmpty } from '@/components/onboarding/PreviewBanner';
import { adminDb } from '@/lib/firebase/admin';
import { newSite } from '@/lib/sites/store';
import { BID_RE, sameKey } from '@/lib/onboarding/create';

// Private preview of a site draft, for the owner to see (and share) before
// it's published. Only someone holding the link's key can open it, and it's
// never indexed. The voice assistant on it is the business's real agent.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Website preview', robots: { index: false, follow: false } };

async function loadDraft(bid, key) {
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

export default async function PreviewPage({ params, searchParams }) {
    const { bid } = await params;
    const { k } = await searchParams;
    const found = await loadDraft(bid, String(k || ''));
    if (!found) notFound();
    const { business, site } = found;
    const pending = Object.values(site.image_jobs || {}).filter((j) => j?.status === 'queued' || j?.status === 'working').length;
    return (
        <>
            <PreviewBanner lang={site.lang} published={site.published === true} ready={Boolean(site.content?.hero_headline)} pendingPhotos={pending} liveHref={`/s/${business.slug}`} />
            {site.content?.hero_headline
                ? <SiteRenderer site={site} slug={business.slug} whatsapp={business.whatsapp_display_number || ''} />
                : <PreviewEmpty lang={site.lang} name={business.name} />}
        </>
    );
}

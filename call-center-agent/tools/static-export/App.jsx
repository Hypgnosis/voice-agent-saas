// The exported page: the same Cinematic template the app serves.
import CinemaTemplate from '@/components/sites/CinemaTemplate';

export default function App({ site, slug, whatsapp, links, page }) {
    return <CinemaTemplate site={site} slug={slug} whatsapp={whatsapp} links={links} page={page} />;
}

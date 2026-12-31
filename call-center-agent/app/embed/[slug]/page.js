import VoiceAgent from '@/components/VoiceAgent';

// This is the standalone embed route that provides an iframe-friendly view
export default async function EmbedPage({ params, searchParams }) {
    const resolvedParams = await params;
    const resolvedSearchParams = await searchParams;
    const slug = resolvedParams.slug || 'yo-te-cuido';
    const parentInstructions = resolvedSearchParams.parentInstructions || resolvedSearchParams.instructions || '';
    // ?lang=es|en: the language of the page the assistant was opened from.
    const pageLang = ['es', 'en'].includes(resolvedSearchParams.lang) ? resolvedSearchParams.lang : '';

    return (
        <div className="w-full h-full overflow-hidden">
            <VoiceAgent slug={slug} parentInstructions={parentInstructions} pageLang={pageLang} />
        </div>
    );
}

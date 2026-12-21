'use client';
// The "draft preview" pill on /preview/:bid. While photos are still being
// rendered it refreshes the page every 15 s, so they appear as they finish.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, Loader2 } from 'lucide-react';

const COPY = {
    en: {
        draft: 'Draft preview · not public yet',
        short: 'Draft preview',
        live: 'Preview · this site is published',
        openLive: 'Open live site',
        photos: (n) => `${n} photo${n === 1 ? '' : 's'} still rendering`,
        emptyTitle: 'Your website is being designed',
        emptyBody: 'The text and photos appear here as soon as they are ready. Leave this page open; it updates on its own.',
    },
    es: {
        draft: 'Vista previa · aún no es pública',
        short: 'Vista previa',
        live: 'Vista previa · este sitio ya está publicado',
        openLive: 'Ver sitio publicado',
        photos: (n) => `${n} foto${n === 1 ? '' : 's'} en proceso`,
        emptyTitle: 'Estamos diseñando su sitio web',
        emptyBody: 'El texto y las fotos aparecerán aquí en cuanto estén listos. Deje esta página abierta; se actualiza sola.',
    },
};

function useAutoRefresh(active) {
    const router = useRouter();
    useEffect(() => {
        if (!active) return undefined;
        const t = setInterval(() => router.refresh(), 15000);
        return () => clearInterval(t);
    }, [active, router]);
}

export default function PreviewBanner({ lang = 'en', published = false, ready = true, pendingPhotos = 0, liveHref }) {
    const t = COPY[lang === 'es' ? 'es' : 'en'];
    useAutoRefresh(!ready || pendingPhotos > 0);
    return (
        <div className="pointer-events-none fixed bottom-4 left-4 z-[70] max-w-[calc(100vw-7rem)]">
            <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-white/10 bg-[#0e0e13]/90 px-3.5 py-2.5 text-[12px] text-[#ececf2] shadow-[0_18px_40px_-18px_rgba(0,0,0,.8)] backdrop-blur-xl">
                <span className="flex items-center gap-2 font-medium">
                    <Eye size={14} className="text-[#a6a6b8]" />
                    {published ? t.live : <><span className="sm:hidden">{t.short}</span><span className="hidden sm:inline">{t.draft}</span></>}
                </span>
                {pendingPhotos > 0 && (
                    <span className="hidden items-center gap-1.5 text-[#a6a6b8] sm:flex">
                        <Loader2 size={12} className="animate-spin" /> {t.photos(pendingPhotos)}
                    </span>
                )}
                {published && liveHref && <a href={liveHref} className="underline underline-offset-2 text-[#d9dbe4]">{t.openLive}</a>}
            </div>
        </div>
    );
}

export function PreviewEmpty({ lang = 'en', name = '' }) {
    const t = COPY[lang === 'es' ? 'es' : 'en'];
    return (
        <main className="grid min-h-[100svh] place-items-center bg-canvas px-6 text-center text-ink">
            <div className="max-w-md animate-rise">
                <Loader2 size={22} className="mx-auto animate-spin text-ink-mute" />
                <p className="mt-6 text-sm text-ink-mute">{name}</p>
                <h1 className="display mt-2 text-[2.2rem] leading-tight">{t.emptyTitle}</h1>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{t.emptyBody}</p>
            </div>
        </main>
    );
}

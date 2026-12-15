// Public: serves a generated site photo from private Firebase Storage.
// File names are random UUIDs, so they can't be enumerated.

import { readSiteImage, ASSET_FILE } from '@/lib/sites/images';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
    const { bid, file } = await params;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(bid || '') || !ASSET_FILE.test(file || '')) {
        return new Response('Not found', { status: 404 });
    }
    try {
        const { buffer, contentType } = await readSiteImage(bid, file);
        return new Response(buffer, {
            headers: {
                'Content-Type': contentType,
                'Cache-Control': 'public, max-age=31536000, immutable',
                'X-Content-Type-Options': 'nosniff',
            },
        });
    } catch (e) {
        if (e?.code === 404) return new Response('Not found', { status: 404 });
        console.error('GET site asset error:', e?.message || e);
        return new Response('Unavailable', { status: 502 });
    }
}

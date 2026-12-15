// Public: serves a generated site photo from site_assets (Firestore).
// Asset ids are random UUIDs and must belong to the business in the path.

import { adminDb } from '@/lib/firebase/admin';
import { readAsset, ASSET_FILE } from '@/lib/sites/assets';

export const dynamic = 'force-dynamic';

const CACHE = 'public, max-age=31536000, immutable';

export async function GET(request, { params }) {
    const { bid, file } = await params;
    const match = ASSET_FILE.exec(file || '');
    if (!adminDb || !/^[A-Za-z0-9_-]{1,128}$/.test(bid || '') || !match) {
        return new Response('Not found', { status: 404 });
    }
    try {
        const asset = await readAsset(adminDb, bid, match[1]);
        if (!asset) return new Response('Not found', { status: 404 });
        return new Response(asset.buffer, {
            headers: {
                'Content-Type': asset.contentType,
                'Cache-Control': CACHE,
                // Let Netlify's CDN keep it too, so Firestore is read about once per photo.
                'CDN-Cache-Control': CACHE,
                'Netlify-CDN-Cache-Control': CACHE,
                'X-Content-Type-Options': 'nosniff',
            },
        });
    } catch (e) {
        console.error('GET site asset error:', e?.message || e);
        return new Response('Unavailable', { status: 502 });
    }
}

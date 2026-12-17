// ═══════════════════════════════════════════════════════════════════════════
// SITE ASSETS — website photos stored in Firestore
// ═══════════════════════════════════════════════════════════════════════════
// The Firebase project has no Storage bucket (checked 2026-12-15), so photos
// are compressed to a web JPEG under 900 KB and kept as bytes in
// site_assets/{uuid} (Firestore's limit is 1 MiB per document). They are
// served by /api/sites/assets/[bid]/[uuid].jpg with year-long CDN caching,
// so each photo is read from Firestore roughly once per CDN edge.
// tools/flow-render-worker.mjs writes the same document shape.
// ═══════════════════════════════════════════════════════════════════════════

import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';

export const ASSETS = 'site_assets';
export const MAX_ASSET_BYTES = 900_000;
export const ASSET_FILE = /^([0-9a-f-]{36})\.(jpg|webp)$/;

// Keys out the flat green background of a cut-out render, then shrinks and
// softens the alpha edge by a pixel so no green fringe is left. No despill:
// it turned green objects (mint) brown in testing. Same chain as
// tools/flow-render-worker.mjs.
export function cutoutFilter(maxWidth) {
    return `[0:v]scale='min(${maxWidth},iw)':-2,format=rgba,chromakey=0x00FF00:0.22:0.04,split[c][a];[a]alphaextract,erosion,gblur=sigma=0.7[m];[c][m]alphamerge`;
}

function ffmpegRun(input, args) {
    return new Promise((resolve, reject) => {
        const proc = spawn(ffmpegInstaller.path, ['-loglevel', 'error', '-i', 'pipe:0', ...args, 'pipe:1']);
        const out = [];
        let err = '';
        proc.stdout.on('data', (c) => out.push(c));
        proc.stderr.on('data', (c) => { err += c; });
        proc.on('error', reject);
        proc.on('close', (code) => (code === 0 && out.length ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg failed: ${err.slice(0, 200) || `exit ${code}`}`))));
        proc.stdin.on('error', () => {});
        proc.stdin.end(input);
    });
}

// Transparent WebP from a green-screen render, small enough for Firestore.
export async function toWebCutout(input) {
    for (const [width, q] of [[1400, 85], [1200, 75], [1000, 65]]) {
        const webp = await ffmpegRun(input, ['-filter_complex', cutoutFilter(width), '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(q), '-pix_fmt', 'yuva420p', '-f', 'webp']);
        if (webp.length <= MAX_ASSET_BYTES) return webp;
    }
    throw new Error('Could not compress the cut-out enough.');
}

function ffmpegJpeg(input, maxWidth, quality) {
    return new Promise((resolve, reject) => {
        const proc = spawn(ffmpegInstaller.path, [
            '-loglevel', 'error', '-i', 'pipe:0',
            '-vf', `scale='min(${maxWidth},iw)':-2`, '-q:v', String(quality),
            '-f', 'mjpeg', 'pipe:1',
        ]);
        const out = [];
        let err = '';
        proc.stdout.on('data', (c) => out.push(c));
        proc.stderr.on('data', (c) => { err += c; });
        proc.on('error', reject);
        proc.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg failed: ${err.slice(0, 200)}`))));
        proc.stdin.on('error', () => {});
        proc.stdin.end(input);
    });
}

// Re-encodes any image to a JPEG small enough for one Firestore document.
export async function toWebJpeg(input) {
    for (const [width, q] of [[1920, 4], [1600, 5], [1600, 8], [1280, 10]]) {
        const jpeg = await ffmpegJpeg(input, width, q);
        if (jpeg.length <= MAX_ASSET_BYTES) return jpeg;
    }
    throw new Error('Could not compress the photo enough.');
}

export async function saveAsset(db, businessId, imageBuffer, { cutout = false } = {}) {
    const data = cutout ? await toWebCutout(imageBuffer) : await toWebJpeg(imageBuffer);
    const ext = cutout ? 'webp' : 'jpg';
    const id = randomUUID();
    await db.collection(ASSETS).doc(id).set({
        business_id: businessId,
        mime: cutout ? 'image/webp' : 'image/jpeg',
        bytes: data.length,
        data,
        created_at: new Date().toISOString(),
    });
    return `/api/sites/assets/${encodeURIComponent(businessId)}/${id}.${ext}`;
}

export async function readAsset(db, businessId, id) {
    const snap = await db.collection(ASSETS).doc(id).get();
    if (!snap.exists || snap.data().business_id !== businessId) return null;
    const { data, mime } = snap.data();
    return { buffer: Buffer.from(data), contentType: mime || 'image/jpeg' };
}

// ═══════════════════════════════════════════════════════════════════════════
// SITE DEPTH — turns a Cinematic site's photos into 3D scenes
// ═══════════════════════════════════════════════════════════════════════════
// For every photo a site shows full screen (the four scenes and each page's
// opening photo) this estimates a depth map (Depth Anything V2, on this
// computer, no API key), softens it, stores it next to the photo and records
// it in sites/{bid}.depth_maps, where DepthPhoto finds it. Photos that already
// have one are skipped, so it is safe to run again after new photos.
//
//   one time:  npm install --prefix tools/site-depth
//   then:      node tools/site-depth/run.mjs <businessId> [--force]
// ═══════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { pipeline, RawImage } from '@huggingface/transformers';
import sharp from 'sharp';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const [bid] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const force = process.argv.includes('--force');
if (!/^[A-Za-z0-9_-]{1,128}$/.test(bid || '')) {
    console.error('Usage: node tools/site-depth/run.mjs <businessId> [--force]');
    process.exit(1);
}
process.loadEnvFile(join(appRoot, '.env.local'));
const { createJiti } = await import(pathToFileURL(join(appRoot, 'node_modules/jiti/lib/jiti.mjs')).href);
const jiti = createJiti(pathToFileURL(join(appRoot, 'package.json')).href, { alias: { '@': appRoot }, interopDefault: true });
const { adminDb } = await jiti.import('@/lib/firebase/admin');
const { readAsset, saveAsset } = await jiti.import('@/lib/sites/assets');
const { resolveImage } = await jiti.import('@/lib/sites/pages');

const ref = adminDb.collection('sites').doc(bid);
const snap = await ref.get();
if (!snap.exists) { console.error('No site for', bid); process.exit(1); }
const site = snap.data();
const urls = new Set(['cine1', 'cine2', 'cine3', 'cine4'].map((s) => site.images?.[s]).filter(Boolean));
for (const page of site.pages || []) { const u = resolveImage(site, page.image); if (u) urls.add(u); }

const depthMaps = { ...(site.depth_maps || {}) };
let estimate = null;
for (const url of urls) {
    const id = url.match(/\/([0-9a-f-]{36})\.(?:jpg|webp)$/)?.[1];
    if (!id) continue;
    if (depthMaps[id] && !force) { console.log('has depth', id); continue; }
    const asset = await readAsset(adminDb, bid, id);
    if (!asset) { console.log('missing photo', id); continue; }
    estimate ||= await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', { dtype: 'fp32' });
    const photo = await sharp(asset.buffer).jpeg().toBuffer();
    const { depth } = await estimate(await RawImage.fromBlob(new Blob([photo])));
    const meta = await sharp(photo).metadata();
    const w = Math.min(1280, meta.width);
    const png = await sharp(Buffer.from(depth.data), { raw: { width: depth.width, height: depth.height, channels: depth.channels } })
        .resize(w, Math.round((w * meta.height) / meta.width), { kernel: 'lanczos3' }).blur(2.2).normalise().png().toBuffer();
    depthMaps[id] = await saveAsset(adminDb, bid, png);
    console.log('depth', id, '->', depthMaps[id]);
}
await ref.update({ depth_maps: depthMaps, updated_at: new Date().toISOString() });
console.log(`Done: ${Object.keys(depthMaps).length} photos in 3D.`);
process.exit(0);

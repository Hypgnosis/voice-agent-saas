// ═══════════════════════════════════════════════════════════════════════════
// SITE IMAGES — Nano Banana 3 photos, stored in Firebase Storage
// ═══════════════════════════════════════════════════════════════════════════
// Files stay private in the bucket and are served through
// /api/sites/assets/[bid]/[file], so no bucket ACL or expiring signed URL
// is needed for a page that must keep working.
// ═══════════════════════════════════════════════════════════════════════════

import { randomUUID } from 'node:crypto';
import { adminStorage } from '@/lib/firebase/admin';
import { MODEL_SITE_IMAGE } from '@/lib/config/models';
import { IMAGE_SLOTS } from '@/lib/sites/schema';
import { withTransientRetry } from '@/lib/ai/retry';

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
export const ASSET_FILE = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;

const GUARDRAILS = ' Photorealistic editorial photograph. No text, no letters, no logos, no signage, no watermarks, no recognizable faces.';

export async function generateSiteImage({ ai, prompt, slot }) {
    const aspectRatio = IMAGE_SLOTS[slot]?.aspect || '16:9';
    const response = await withTransientRetry(() => ai.models.generateContent({
        model: MODEL_SITE_IMAGE,
        contents: `${String(prompt).slice(0, 1500)}${GUARDRAILS}`,
        config: {
            responseModalities: ['IMAGE'],
            imageConfig: { aspectRatio, imageSize: '1K' },
        },
    }));
    const parts = response?.candidates?.[0]?.content?.parts || [];
    const image = parts.find((p) => p.inlineData?.data && !p.thought);
    if (!image) {
        const reason = response?.candidates?.[0]?.finishReason || response?.promptFeedback?.blockReason || 'no image returned';
        throw new Error(`The image model did not return a picture (${reason}).`);
    }
    const mimeType = image.inlineData.mimeType || 'image/png';
    return { buffer: Buffer.from(image.inlineData.data, 'base64'), mimeType };
}

function bucket() {
    if (!adminStorage) throw new Error('Firebase Storage is not configured.');
    const name = process.env.FIREBASE_STORAGE_BUCKET;
    if (!name) throw new Error('FIREBASE_STORAGE_BUCKET is not set.');
    return adminStorage.bucket(name);
}

export async function storeSiteImage(businessId, { buffer, mimeType }) {
    const ext = EXT[mimeType] || 'png';
    const fileName = `${randomUUID()}.${ext}`;
    await bucket().file(`sites/${businessId}/${fileName}`).save(buffer, {
        metadata: { contentType: mimeType, cacheControl: 'public, max-age=31536000, immutable' },
        resumable: false,
        public: false,
    });
    return `/api/sites/assets/${encodeURIComponent(businessId)}/${fileName}`;
}

export async function readSiteImage(businessId, fileName) {
    const file = bucket().file(`sites/${businessId}/${fileName}`);
    const [buffer] = await file.download();
    const [meta] = await file.getMetadata();
    return { buffer, contentType: meta.contentType || 'image/png' };
}

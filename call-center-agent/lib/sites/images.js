// ═══════════════════════════════════════════════════════════════════════════
// SITE IMAGES — Nano Banana 3 photos for generated sites
// ═══════════════════════════════════════════════════════════════════════════
// Where renders happen (SITE_IMAGE_PROVIDER):
//  - "flow" (default): queued in Firestore (site_render_jobs) and rendered by
//    tools/flow-render-worker.mjs through the owner's Google Flow account on
//    the studio computer. Needs that worker running.
//  - "gemini": rendered in this request through the Gemini API (needs a key
//    with billing on; free-tier keys get no Nano Banana 3 quota).
// Either way the photo ends up in site_assets (see ./assets.js).
// ═══════════════════════════════════════════════════════════════════════════

import { MODEL_SITE_IMAGE } from '@/lib/config/models';
import { IMAGE_SLOTS } from '@/lib/sites/schema';
import { withTransientRetry } from '@/lib/ai/retry';

export const IMAGE_PROVIDER = process.env.SITE_IMAGE_PROVIDER === 'gemini' ? 'gemini' : 'flow';
export const RENDER_JOBS = 'site_render_jobs';
export const WORKER_HEARTBEAT = { collection: 'system', doc: 'flow_render_worker' };

export const GUARDRAILS = ' Photorealistic editorial photograph. No text, no letters, no logos, no signage, no watermarks, no recognizable faces.';

// Cut-out objects are rendered on flat chroma-key green and keyed out later
// (see assets.js). Tested 2026-12-16: Nano Banana 3 keeps the green clean and
// even green objects like mint survive the key.
export const CUTOUT_SUFFIX = ' One single isolated object, centered, filling about 60 percent of the frame, nothing else in the picture. The entire background is a perfectly flat, uniform, solid pure chroma-key green (#00FF00): no gradient, no texture, no floor, no horizon, no shadow on the background, and no green tint or green reflections on the object. Studio product photography, soft even light, crisp clean edges, photorealistic. No text, no letters, no logos, no hands, no people.';

export function renderPrompt(slot, prompt) {
    const base = String(prompt).slice(0, 1500);
    return IMAGE_SLOTS[slot]?.cutout ? `${base}${CUTOUT_SUFFIX}` : `${base}${GUARDRAILS}`;
}

export async function queueFlowRender(db, { businessId, slot, prompt, uid }) {
    const ref = db.collection(RENDER_JOBS).doc();
    await ref.set({
        business_id: businessId,
        slot,
        aspect_ratio: IMAGE_SLOTS[slot]?.aspect || '16:9',
        cutout: Boolean(IMAGE_SLOTS[slot]?.cutout),
        prompt: renderPrompt(slot, prompt),
        status: 'queued',
        requested_by: uid || null,
        created_at: new Date().toISOString(),
    });
    return ref.id;
}

export async function renderWorkerStatus(db) {
    const snap = await db.collection(WORKER_HEARTBEAT.collection).doc(WORKER_HEARTBEAT.doc).get();
    const lastSeen = snap.exists ? snap.data().last_seen : null;
    const online = Boolean(lastSeen && Date.now() - Date.parse(lastSeen) < 90_000);
    return {
        online,
        last_seen: lastSeen,
        flow_ready: online && snap.data().flow_ready === true,
        why: online ? String(snap.data().why || '') : '',
    };
}

export async function generateSiteImage({ ai, prompt, slot }) {
    const aspectRatio = IMAGE_SLOTS[slot]?.aspect || '16:9';
    const response = await withTransientRetry(() => ai.models.generateContent({
        model: MODEL_SITE_IMAGE,
        contents: renderPrompt(slot, prompt),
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
    return Buffer.from(image.inlineData.data, 'base64');
}

// POST { slot, prompt? }: generate one site photo with Nano Banana 3.

import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { handleAuthError } from '@/lib/auth/verifySession';
import { requireSiteAccess, getSite, saveSite, consumeQuota } from '@/lib/sites/store';
import { generateSiteImage, storeSiteImage } from '@/lib/sites/images';
import { IMAGE_SLOTS } from '@/lib/sites/schema';
import { resolveGeminiKey } from '@/lib/ai/geminiKey';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request, { params }) {
    let session, business;
    try {
        const { bid } = await params;
        ({ session, business } = await requireSiteAccess(request, bid));
    } catch (e) {
        return handleAuthError(e);
    }

    try {
        const body = await request.json().catch(() => ({}));
        const slot = String(body.slot || '');
        if (!IMAGE_SLOTS[slot]) return NextResponse.json({ error: 'Unknown image slot' }, { status: 400 });

        const site = await getSite(business);
        const prompt = String(body.prompt || site.image_prompts?.[slot] || '').trim();
        if (!prompt) return NextResponse.json({ error: 'Generate the site text first, or describe the photo you want.' }, { status: 400 });

        const apiKey = resolveGeminiKey(business);
        if (!apiKey) return NextResponse.json({ error: 'AI is not configured for this business.' }, { status: 503 });
        if (!(await consumeQuota(business.id, 'images'))) {
            return NextResponse.json({ error: 'Daily limit for photos reached. Try again tomorrow.' }, { status: 429 });
        }

        const ai = new GoogleGenAI({ apiKey });
        const image = await generateSiteImage({ ai, prompt, slot });
        const url = await storeSiteImage(business.id, image);

        // set(..., { merge: true }) merges map fields key by key, so photos
        // generated in parallel don't overwrite each other.
        await saveSite(business.id, {
            images: { [slot]: url },
            image_prompts: { [slot]: prompt.slice(0, 1200) },
        }, session.uid);

        return NextResponse.json({ slot, url });
    } catch (e) {
        const message = String(e?.message || e);
        console.error('POST /api/businesses/[bid]/site/image error:', message.slice(0, 500));
        if (e?.status === 429 && /free_tier/i.test(message)) {
            // Seen 2026-12-15: free-tier keys get a quota of 0 for Nano Banana 3.
            return NextResponse.json({
                error: "This Gemini API key is on Google's free tier, which doesn't include Nano Banana 3. Turn on billing for the key's Google AI Studio project, or add a paid key under AI Credentials.",
            }, { status: 402 });
        }
        if (e?.status === 429) {
            return NextResponse.json({ error: "Google's image quota is used up for the moment. Try again in a few minutes." }, { status: 429 });
        }
        return NextResponse.json({ error: 'Could not create that photo. Try again, or change the description.' }, { status: 502 });
    }
}

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { GoogleGenAI } from '@google/genai';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { decrypt, isEncrypted } from '@/lib/crypto/vault';
import { buildAgentPrompt, openingLanguage } from '@/lib/agent/prompt';

export const dynamic = 'force-dynamic';

const LIVE_MODEL = 'models/gemini-2.5-flash-native-audio-latest';
const PLATFORM_GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Each business may bring its own Gemini API key (billed/rate-limited under
// their own account) via the vault-encrypted integrations.gemini_api_key
// field. Falls back to the platform's key for tenants who haven't
// configured their own yet.
function resolveGeminiKey(business) {
    let key = business?.integrations?.gemini_api_key || '';
    if (key && isEncrypted(key)) {
        try {
            key = decrypt(key);
        } catch (e) {
            console.error('Failed to decrypt gemini_api_key for tenant, falling back to platform key:', e.message);
            key = '';
        }
    }
    return key || PLATFORM_GEMINI_API_KEY || '';
}

export async function POST(request, { params }) {
    try {
        if (!adminDb) {
            return NextResponse.json({ error: 'Firebase not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in your environment variables.' }, { status: 503 });
        }

        const resolvedParams = await params;
        const slug = resolvedParams.slug;

        // Public, unauthenticated endpoint (called by the embed widget) — rate
        // limit per-IP per-slug so it can't be used to mint unlimited tokens.
        const ip = getClientIp(request);
        const { success } = await checkRateLimit(`config:${slug}:${ip}`);
        if (!success) {
            return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
        }

        const data = await request.json().catch(() => ({}));
        const parentInstructions = data.parent_app_instructions || "";
        // Language of the page the visitor opened the agent from ('es' | 'en').
        const pageLang = ['es', 'en'].includes(data.lang) ? data.lang : '';

        // Query Firestore for business config
        const snapshot = await adminDb.collection('businesses')
            .where('slug', '==', slug)
            .where('active', '==', true)
            .limit(1)
            .get();

        if (snapshot.empty) {
            return NextResponse.json({ error: `Agent "${slug}" not found. Create it first in the Command Center.` }, { status: 404 });
        }

        const business = snapshot.docs[0].data();

        const geminiKey = resolveGeminiKey(business);
        if (!geminiKey) {
            return NextResponse.json({ error: 'AI not configured for this business.' }, { status: 503 });
        }
        const ai = new GoogleGenAI({ apiKey: geminiKey });

        // Same prompt builder as the phone agent, so every channel shares the business facts.
        const primaryLang = openingLanguage(business, pageLang).code;
        const phoneNumber = business.phone_number || '';
        const systemPrompt = buildAgentPrompt(business, { channel: 'web', parentInstructions, lang: pageLang });

        // ─────────────────────────────────────────────────────────────────
        // SECURITY: never send the master GEMINI_API_KEY to the browser.
        // Mint a short-lived, single-use, config-locked ephemeral token
        // instead. `liveConnectConstraints` + `lockAdditionalFields: []`
        // bakes the model and system prompt into the token itself, so a
        // captured token can start exactly one Live session with THIS
        // business's exact configuration — it can't be replayed against a
        // different prompt/model, reused for a second session, or used for
        // any non-Live Gemini API call.
        // ─────────────────────────────────────────────────────────────────
        const liveConfig = {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } },
            systemInstruction: { parts: [{ text: systemPrompt }] },
            outputAudioTranscription: {},
            inputAudioTranscription: {}
        };

        const token = await ai.authTokens.create({
            config: {
                uses: 1,
                newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(), // must open the WS within 60s
                expireTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // session hard-closes after 30 min
                liveConnectConstraints: { model: LIVE_MODEL, config: liveConfig },
                lockAdditionalFields: [],
                httpOptions: { apiVersion: 'v1alpha' }
            }
        });

        return NextResponse.json({
            ephemeral_token: token.name,
            model: LIVE_MODEL,
            primary_lang: primaryLang,
            phone_number: phoneNumber,
            business_name: business.name || ''
        });
    } catch (e) {
        console.error('POST /api/agent/[slug]/config error:', e);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

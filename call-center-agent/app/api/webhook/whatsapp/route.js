import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { GoogleGenAI } from '@google/genai';
import { v4 as uuidv4 } from 'uuid';
import { isInternalAgent, getInternalSystemPrompt, getInternalToolDeclarations } from '@/lib/tools/internalAgentTools';
import { dispatchToolCall } from '@/lib/tools/calendarFunctions';
import { decrypt, isEncrypted } from '@/lib/crypto/vault';
import { resolveWhatsAppToken, sendWhatsApp, sendWhatsAppText, uploadWhatsAppMedia, downloadWhatsAppMedia } from '@/lib/whatsapp/meta';
import { pcmToWhatsAppAudio } from '@/lib/whatsapp/audio';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Per-customer conversation memory: whatsapp_threads/{businessId}_{customer}
// keeps the last turns, so one customer's chat never leaks into another's.
const THREAD_TURNS = 20;

const PLATFORM_GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const META_APP_SECRET = process.env.META_APP_SECRET;
const OPENCLAW_URL = process.env.OPENCLAW_URL || 'http://127.0.0.1:3000/api/v1/tasks';
const GATEWAY_TOKEN = process.env.GATEWAY_TOKEN;

// Verifies the raw request body against Meta's X-Hub-Signature-256 header
// using the app secret. Fails closed: unset secret => reject everything.
function verifyMetaSignature(rawBody, signatureHeader) {
    if (!META_APP_SECRET) {
        console.error('❌ META_APP_SECRET not configured — rejecting all webhook traffic.');
        return false;
    }
    if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false;

    const expectedHex = crypto.createHmac('sha256', META_APP_SECRET).update(rawBody, 'utf8').digest('hex');
    const providedHex = signatureHeader.slice('sha256='.length);

    const expected = Buffer.from(expectedHex, 'hex');
    const provided = Buffer.from(providedHex, 'hex');
    if (expected.length !== provided.length) return false;
    return crypto.timingSafeEqual(expected, provided);
}

// ─── Per-tenant credential resolution ───────────────────────────────────────
// Each business may bring its own Gemini API key and WhatsApp access token
// (billed/rate-limited under their own accounts) via the vault-encrypted
// business.integrations fields. Falls back to the platform's own keys for
// tenants who haven't configured their own yet.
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

async function sendWhatsAppMessage(phoneNumberId, toNumber, text, accessToken) {
    try {
        await sendWhatsAppText(phoneNumberId, toNumber, text, accessToken);
    } catch (e) {
        console.error("Failed to send WhatsApp message:", e);
    }
}

async function triggerOpenClaw(patientPhone, bookData, conversationHistory) {
    if (!GATEWAY_TOKEN) {
        console.warn("⚠️ OPENCLAW: Skipping handoff. GATEWAY_TOKEN not set.");
        return;
    }

    const payload = {
        task: `A patient consultation just concluded on WhatsApp. You are the autonomous administrative backend.

1. Execute the 'calendar_tetris' skill to find a valid overlapping slot.
2. Execute the 'whatsapp_notify' skill to proactively message the patient back with their confirmed slot.

Patient Phone: ${patientPhone}
Extracted Intent Data:
${JSON.stringify(bookData, null, 2)}

Recent Context:
${conversationHistory.map(msg => `${msg.role}: ${msg.parts[0].text}`).join('\n')}
        `,
        allowed_skills: ["calendar_tetris", "whatsapp_notify"]
    };

    try {
        console.log(`⚙️ Waking up OpenClaw for patient ${patientPhone}...`);
        const res = await fetch(OPENCLAW_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${GATEWAY_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        if (res.ok) console.log("✅ OpenClaw accepted the task.");
        else console.error("❌ OpenClaw rejected task:", await res.text());
    } catch (e) {
        console.error("❌ Failed to reach OpenClaw container:", e);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// NEW VOICE PIPELINE (Gemini Native Audio)
// ═══════════════════════════════════════════════════════════════════════════

// Voice replies: transcode Gemini's PCM to a WhatsApp voice note and upload it
// straight to WhatsApp's media store (no Firebase Storage bucket needed).
async function sendVoiceReply(pcmBuffer, phoneNumberId, customerPhone, accessToken) {
    const audio = await pcmToWhatsAppAudio(pcmBuffer);
    const mediaId = await uploadWhatsAppMedia(phoneNumberId, audio.buffer, audio.mimeType, audio.fileName, accessToken);
    const result = await sendWhatsApp(phoneNumberId, customerPhone, { type: 'audio', audio: { id: mediaId } }, accessToken);
    if (!result.ok) throw new Error(`Meta rejected the audio message: ${result.data?.error?.message || 'unknown error'}`);
}

// Meta re-delivers a webhook when we answer slowly; remember each message id
// once so a retry never produces a second reply.
async function alreadyHandled(messageId) {
    if (!messageId) return false;
    try {
        await adminDb.collection('whatsapp_processed').doc(String(messageId)).create({ at: new Date().toISOString() });
        return false;
    } catch (e) {
        if (e?.code === 6) return true; // ALREADY_EXISTS
        throw e;
    }
}

function threadRef(businessId, customerPhone) {
    return adminDb.collection('whatsapp_threads').doc(`${businessId}_${String(customerPhone).replace(/\D/g, '')}`);
}

// 1. META WEBHOOK VERIFICATION (GET)
export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("hub.mode");
    const token = searchParams.get("hub.verify_token");
    const challenge = searchParams.get("hub.challenge");

    // Failsafe: strip any invisible quotes or whitespace from the Netlify environment variable
    const expectedToken = (process.env.META_VERIFY_TOKEN || '').replace(/['"]/g, '').trim();

    if (mode === "subscribe" && token === expectedToken) {
        console.log("✅ Meta Webhook verified successfully.");

        // Meta strictly requires a raw Response with text/plain (NOT NextResponse)
        return new Response(challenge, {
            status: 200,
            headers: {
                'Content-Type': 'text/plain',
            },
        });
    }

    console.error(`❌ Webhook verification failed. Mode: ${mode}, Token match: ${token === expectedToken}`);
    return new Response("Forbidden", { status: 403 });
}

// 2. INCOMING WHATSAPP MESSAGE (POST) — Multi-tenant via phone_number_id
export async function POST(request) {
    let claimedMessageId = null;
    try {
        // Read the raw bytes FIRST — signature verification must run over the
        // exact bytes Meta signed, before any JSON parsing.
        const rawBody = await request.text();
        const signature = request.headers.get('x-hub-signature-256');

        if (!verifyMetaSignature(rawBody, signature)) {
            console.error('❌ WhatsApp webhook signature verification failed. Rejecting request.');
            return new Response('Forbidden', { status: 403 });
        }

        const data = JSON.parse(rawBody);

        // Delivery receipts (sent / delivered / read / failed). Nothing to
        // answer, but failures are the ONLY place Meta says why a message
        // never arrived (payment, 24-hour window, blocked number...), so keep them.
        const statuses = data.entry?.[0]?.changes?.[0]?.value?.statuses;
        if (statuses) {
            const statusPhoneId = data.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id || '';
            for (const s of statuses) {
                const errors = (s.errors || []).map((e) => ({ code: e.code ?? null, title: e.title || '', message: e.message || '', details: e.error_data?.details || '' }));
                console.log(`WhatsApp status ${s.status} for ${s.recipient_id} (${s.id})${errors.length ? ` errors: ${JSON.stringify(errors)}` : ''}`);
                if (s.status === 'failed') {
                    await adminDb.collection('whatsapp_delivery_failures').add({
                        message_id: s.id || '',
                        recipient: s.recipient_id || '',
                        phone_number_id: statusPhoneId,
                        errors,
                        at: new Date().toISOString(),
                    }).catch((err) => console.error('Could not save delivery failure:', err.message));
                }
            }
            return new Response("OK", { status: 200 });
        }

        // Ensure there is actually a text message to process
        const incomingMessages = data.entry?.[0]?.changes?.[0]?.value?.messages;
        if (!incomingMessages || incomingMessages.length === 0) {
            return new Response("OK", { status: 200 });
        }

        const entry = data.entry?.[0] || {};
        const changes = entry.changes?.[0] || {};
        const value = changes.value || {};

        // THIS IS THE CRITICAL KEY FOR MULTI-TENANT ROUTING
        const phoneNumberId = value.metadata?.phone_number_id;

        const message = value.messages[0];
        const patientPhone = message.from;

        // 🚀 MULTI-TENANT QUERY: Find the business by their WhatsApp Phone Number ID.
        // Moved ahead of any Meta API calls (media download, replies) so we
        // resolve this tenant's OWN Gemini key + WhatsApp token before ever
        // making an outbound request on their behalf.
        const bSnap = await adminDb.collection('businesses')
            .where('whatsapp_number_id', '==', phoneNumberId)
            .where('active', '==', true)
            .limit(1)
            .get();

        if (bSnap.empty) {
            // 200, not 404: Meta keeps retrying failed deliveries and can
            // disable a webhook that errors too often.
            console.error(`❌ Unrecognized WhatsApp Number ID: ${phoneNumberId}`);
            return NextResponse.json({ status: "unknown_number" }, { status: 200 });
        }

        const businessDoc = bSnap.docs[0];
        const business = businessDoc.data();
        const bid = businessDoc.id;
        const slug = business.slug;

        if (await alreadyHandled(message.id)) {
            console.log(`↩️ Duplicate delivery of ${message.id} ignored.`);
            return NextResponse.json({ status: "duplicate" }, { status: 200 });
        }
        claimedMessageId = message.id;

        const accessToken = resolveWhatsAppToken(business);
        const geminiKey = resolveGeminiKey(business);

        if (!geminiKey) {
            console.error(`❌ No Gemini API key available for tenant "${slug}" (neither tenant-configured nor platform default).`);
            return NextResponse.json({ error: "AI not configured for this business." }, { status: 503 });
        }

        const ai = new GoogleGenAI({ apiKey: geminiKey });

        let userText = "";
        let isAudioIncoming = false;
        let base64Audio = null;
        let mimeType = "";

        // 1. Candado dinámico: Rechazar lo que NO sea texto, audio o voice (ej. imágenes, stickers)
        if (message.type !== "text" && message.type !== "audio" && message.type !== "voice") {
            await sendWhatsAppMessage(phoneNumberId, patientPhone, "Lo siento, por ahora solo puedo procesar texto y notas de voz.", accessToken);
            return NextResponse.json({ status: "media_ignored" }, { status: 200 });
        }

        // 2. Extraer el contenido dependiendo del tipo
        if (message.type === "text") {
            userText = message.text.body;
        } else if (message.type === "audio" || message.type === "voice") {
            isAudioIncoming = true;
            try {
                // Extraer el ID correcto de la nota de voz o archivo de audio
                const mediaId = message.type === "voice" ? message.voice.id : message.audio.id;
                mimeType = message.type === "voice" ? message.voice.mime_type : message.audio.mime_type;

                console.log(`🎙️ Audio/Voice message received (${mediaId}). Downloading...`);
                base64Audio = (await downloadWhatsAppMedia(mediaId, accessToken)).toString('base64');
                console.log(`✅ Audio downloaded and encoded to base64.`);
                userText = "[Voice note received]";
            } catch (err) {
                console.error("❌ Failed to process incoming audio:", err);
                await sendWhatsAppMessage(phoneNumberId, patientPhone, "Lo siento, tuve un problema escuchando tu mensaje de voz. ¿Podrías escribirlo?", accessToken);
                return NextResponse.json({ status: "audio_failed" }, { status: 200 });
            }
        }

        // Conversation history for THIS customer only. (It used to be the last
        // 10 WhatsApp logs of the whole business, which mixed customers.)
        const thread = threadRef(bid, patientPhone);
        const threadSnap = await thread.get();
        const pastTurns = threadSnap.exists ? (threadSnap.data().turns || []) : [];
        const history = pastTurns
            .filter((t) => t?.text)
            .map((t) => ({ role: t.role === 'model' ? 'model' : 'user', parts: [{ text: t.text }] }));

        // Construir el payload dinámico para Gemini
        const userParts = [];

        // Si hay texto, lo agregamos
        if (userText && userText.trim() !== "") {
            userParts.push({ text: userText });
        }

        // Si hay audio en Base64, lo agregamos
        if (base64Audio) {
            userParts.push({
                inlineData: {
                    mimeType: mimeType || "audio/ogg", // Fallback por si acaso
                    data: base64Audio
                }
            });
        }

        // Evitar que el agente procese un mensaje completamente vacío
        if (userParts.length === 0) {
             console.log("Mensaje vacío, ignorando.");
             return NextResponse.json({ status: "empty_payload" }, { status: 200 });
        }

        // Agregar al historial
        history.push({ role: 'user', parts: userParts });

        // ═══════════════════════════════════════════════════════════════════
        // ROUTE: Internal Agent (Dra. Mya) vs. Standard Receptionist
        // ═══════════════════════════════════════════════════════════════════
        let agentResult;

        if (isInternalAgent(slug)) {
            agentResult = await handleInternalAgent(business, history, isAudioIncoming, ai);
        } else {
            agentResult = await handleStandardAgent(business, history, patientPhone, phoneNumberId, isAudioIncoming, ai);
        }

        const cleanText = agentResult.text;
        const replyAudioBuffer = agentResult.audioBuffer;

        // Save to Firebase
        const now = new Date().toISOString();
        await adminDb.collection('call_logs').add({
            id: uuidv4(),
            business_id: bid,
            business_slug: slug,
            caller_phone: patientPhone,
            caller_text: userText, // If native audio, we don't have perfect caller_text initially. Gemini will respond mostly to audio.
            agent_text: cleanText || "[Audio reply]",
            language: "auto",
            channel: "whatsapp",
            incoming_type: isAudioIncoming ? "audio" : "text",
            timestamp: now
        });

        // Remember this exchange for the customer's next message.
        const newTurns = [
            ...pastTurns,
            { role: 'user', text: userText, at: now },
            ...(cleanText ? [{ role: 'model', text: cleanText, at: now }] : []),
        ].slice(-THREAD_TURNS);
        await thread.set({ business_id: bid, customer: patientPhone, turns: newTurns, updated_at: now }, { merge: true });

        // Update call count
        await adminDb.collection('businesses').doc(bid).update({
            call_count: (business.call_count || 0) + 1
        });

        // Send Reply via Meta (Audio or Text)
        if (isAudioIncoming && replyAudioBuffer) {
            try {
                console.log(`📤 Uploading and sending audio reply...`);
                await sendVoiceReply(replyAudioBuffer, phoneNumberId, patientPhone, accessToken);
            } catch (err) {
                console.error("❌ Failed to upload/send audio, falling back to text:", err);
                await sendWhatsAppMessage(phoneNumberId, patientPhone, cleanText || "Error processing voice note.", accessToken);
            }
        } else if (cleanText) {
            await sendWhatsAppMessage(phoneNumberId, patientPhone, cleanText, accessToken);
        }

        return NextResponse.json({ status: "success" }, { status: 200 });

    } catch (e) {
        console.error("WhatsApp Webhook Error:", e);
        // Let Meta's retry process this message again.
        if (claimedMessageId) {
            await adminDb.collection('whatsapp_processed').doc(String(claimedMessageId)).delete().catch(() => {});
        }
        return NextResponse.json({ status: "error" }, { status: 500 });
    }
}


// ═══════════════════════════════════════════════════════════════════════════
// INTERNAL AGENT — Two-trip Function Calling for Dra. Mya
// ═══════════════════════════════════════════════════════════════════════════
async function handleInternalAgent(business, history, isAudioIncoming, ai) {
    const timezone = business.timezone || 'America/Merida';
    const systemPrompt = getInternalSystemPrompt(business, timezone);
    const toolDeclarations = getInternalToolDeclarations();

    console.log('🩺 Internal Agent activated — Function Calling mode');

    // Hop 1: THE BRAIN (Logic and Function Calling)
    const config = {
        systemInstruction: systemPrompt,
        tools: [{ functionDeclarations: toolDeclarations }],
    };

    // ── FIRST TRIP: Send message with tools available ───────────────────
    const firstResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: history,
        config: config,
    });

    // ── CHECK: Did Gemini request any tool calls? ───────────────────────
    const functionCalls = firstResponse.functionCalls;

    let finalBrainText = "";

    if (!functionCalls || functionCalls.length === 0) {
        // No tools needed — Gemini answered directly
        finalBrainText = cleanResponse(firstResponse.text || '');
    } else {
        // ── EXECUTE ALL REQUESTED TOOLS ─────────────────────────────────────
        console.log(`🔧 Gemini requested ${functionCalls.length} tool call(s)`);

        const modelFunctionCallParts = functionCalls.map(fc => ({
            functionCall: { name: fc.name, args: fc.args },
        }));

        const functionResponseParts = [];
        for (const fc of functionCalls) {
            try {
                console.log(`  → Executing: ${fc.name}(${JSON.stringify(fc.args)})`);
                const result = await dispatchToolCall(fc.name, fc.args || {}, business);
                functionResponseParts.push({ functionResponse: { name: fc.name, response: result } });
            } catch (error) {
                console.error(`  ✗ Tool "${fc.name}" failed:`, error);
                functionResponseParts.push({
                    functionResponse: { name: fc.name, response: { status: 'error', message: 'Fallo de conexión.', details: error.message } }
                });
            }
        }

        // ── SECOND TRIP: Feed tool results back to Gemini ───────────────────
        const secondTripContents = [
            ...history,
            { role: 'model', parts: modelFunctionCallParts },
            { role: 'user', parts: functionResponseParts },
        ];

        const secondResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: secondTripContents,
            config: config,
        });

        finalBrainText = cleanResponse(secondResponse.text || '');
    }

    // Hop 2: THE VOICE (TTS)
    let audioBuffer = null;
    if (isAudioIncoming && finalBrainText) {
        console.log("🗣️ Synthesizing native TTS audio from Internal Agent...");
        try {
            const audioResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash-preview-tts',
                contents: finalBrainText,
                config: {
                    responseModalities: ["AUDIO"],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } }
                }
            });
            const inlineData = audioResponse.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
            if (inlineData) {
                console.log("🎵 Gemini Audio MIME Type (Internal):", inlineData.mimeType);
                audioBuffer = Buffer.from(inlineData.data, 'base64');
            }
        } catch (e) {
            console.error("❌ Native TTS generation failed:", e);
        }
    }

    return { text: finalBrainText, audioBuffer };
}


// ═══════════════════════════════════════════════════════════════════════════
// STANDARD AGENT — Original multi-tenant receptionist (unchanged logic)
// ═══════════════════════════════════════════════════════════════════════════
async function handleStandardAgent(business, history, patientPhone, phoneNumberId, isAudioIncoming, ai) {
    const systemPrompt = `You are a professional, friendly AI receptionist for ${business.name}.
BUSINESS DESCRIPTION: ${business.description}
KNOWLEDGE BASE: ${business.knowledge_base}

VOICE AGENT BOOKING SYSTEM:
- When a patient agrees to book an appointment, output the special tag at the VERY END of your response.
- Format: [BOOK] {"date": "ISO_DATE", "type": "live/async", "symptoms": "BRIEF_SYMPTOMS"}
- NEVER mention the code "[BOOK]" out loud.

RULES:
- Keep answers brief, conversational, and natural.
- Do NOT use markdown.
- Match the caller's language.`;

    // Hop 1: THE BRAIN
    const config = { systemInstruction: systemPrompt };

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: history,
        config: config
    });

    let finalBrainText = response.text || '';
    let bookData = null;

    // Check for Booking Intent
    const bookMatch = finalBrainText.match(/\[BOOK\]\s*(\{.*?\})/s);
    if (bookMatch) {
        try {
            bookData = JSON.parse(bookMatch[1]);
            console.log(`🚀 Booking Intent detected for ${patientPhone}:`, bookData);
            finalBrainText = finalBrainText.replace(/\[BOOK\]\s*\{.*?\}/gs, '').trim();

            triggerOpenClaw(patientPhone, bookData, history).catch(console.error);
        } catch (e) {
            console.error("Failed to parse BOOK tag:", e);
        }
    }

    finalBrainText = cleanResponse(finalBrainText);

    // Hop 2: THE VOICE (TTS)
    let audioBuffer = null;
    if (isAudioIncoming && finalBrainText) {
        console.log("🗣️ Synthesizing native TTS audio from Standard Agent...");
        try {
            const audioResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash-preview-tts',
                contents: finalBrainText,
                config: {
                    responseModalities: ["AUDIO"],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } }
                }
            });
            const inlineData = audioResponse.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
            if (inlineData) {
                console.log("🎵 Gemini Audio MIME Type (Standard):", inlineData.mimeType);
                audioBuffer = Buffer.from(inlineData.data, 'base64');
            }
        } catch (e) {
            console.error("❌ Native TTS generation failed:", e);
        }
    }

    return { text: finalBrainText, audioBuffer };
}


// ═══════════════════════════════════════════════════════════════════════════
// UTILS
// ═══════════════════════════════════════════════════════════════════════════
function cleanResponse(text) {
    return text
        .replace(/\[(EN|ES|FR|PT)\]/gi, '')
        .replace(/\[BOOK\]\s*\{.*?\}/gs, '')
        .trim();
}

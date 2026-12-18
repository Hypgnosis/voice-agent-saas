'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, PhoneOff, Volume2, VolumeX } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import Orb from '@/components/brand/Orb';

const EXAMPLE_PROMPTS = {
    en: [
        { label: 'What are your hours?', text: 'What are your hours?' },
        { label: 'Book an appointment', text: "I'd like to book an appointment." },
        { label: 'What services do you offer?', text: 'What services do you offer?' },
    ],
    es: [
        { label: '¿Cuál es su horario?', text: '¿Cuál es su horario?' },
        { label: 'Agendar una cita', text: 'Me gustaría agendar una cita.' },
        { label: '¿Qué servicios ofrecen?', text: '¿Qué servicios ofrecen?' },
    ],
};

export default function VoiceAgent({ slug = 'yo-te-cuido', parentInstructions = '' }) {
    const [active, setActive] = useState(false);
    const [muted, setMuted] = useState(true);
    const [status, setStatus] = useState('Ready');
    const [messages, setMessages] = useState([]);
    const [duration, setDuration] = useState(0);
    const [config, setConfig] = useState(null);
    const [handoffRequested, setHandoffRequested] = useState(false);

    // Refs for holding mutable audio contexts and WebSockets without triggering re-renders
    const audioCtxRef = useRef(null);
    const outputAudioCtxRef = useRef(null);
    const wsRef = useRef(null);
    const streamRef = useRef(null);
    const processorRef = useRef(null);
    const nextAudioTimeRef = useRef(0);
    const timerRef = useRef(null);
    
    // Audio level meters: the orb follows whoever is speaking
    const analyserRef = useRef(null);
    const outAnalyserRef = useRef(null);
    const levelRef = useRef(0);
    const speakingRef = useRef(null);
    const rafRef = useRef(null);
    const recognitionRef = useRef(null);
    const currentAgentTextRef = useRef('');
    const currentUserTextRef = useRef('');
    const chatEndRef = useRef(null);
    const kickoffTextRef = useRef('Hello! Begin.');

    const logConversation = async (role, text, escalated = false) => {
        if (!text?.trim()) return;
        try {
            await fetch(`/api/agent/${slug}/log`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ role, text, channel: 'iframe', ...(escalated ? { escalated: true } : {}) })
            });
        } catch(e) { console.error("Log failed", e); }
    };

    const cleanTranscript = (text) => {
        if (!text) return '';
        return text
            .replace(/<thought>[\s\S]*?(?:<\/thought>|$)/gi, '')
            .replace(/\b(?:Thought|Thinking):\s*.+?(?=\n|$)/gi, '')
            .replace(/\[(EN|ES|FR|PT)\]/gi, '')
            .replace(/\[BOOK\]\s*(\{.*?\})?/gs, '')
            .replace(/\[TRANSFER\]/gi, '')
            .trim();
    };

    const updateLastAgentMessage = (textChunk) => {
        currentAgentTextRef.current += textChunk;
        setMessages(prev => {
            const rawText = currentAgentTextRef.current;
            const cleanedText = cleanTranscript(rawText);
            
            if (prev.length === 0 || prev[prev.length - 1].role !== 'agent' || prev[prev.length - 1].status === 'final') {
                 return [...prev, { id: uuidv4(), role: 'agent', text: cleanedText, time: new Date() }];
            }
            const newMessages = [...prev];
            newMessages[newMessages.length - 1] = { ...newMessages[newMessages.length - 1], text: cleanedText };
            return newMessages;
        });
    };

    // Accumulate user input transcription into a single bubble (mirrors agent pattern)
    const updateLastUserMessage = (textChunk) => {
        currentUserTextRef.current += textChunk;
        const cleanedText = currentUserTextRef.current.trim();
        if (!cleanedText) return;
        setMessages(prev => {
            if (prev.length === 0 || prev[prev.length - 1].role !== 'user' || prev[prev.length - 1].status === 'final') {
                return [...prev, { id: uuidv4(), role: 'user', text: cleanedText, time: new Date() }];
            }
            const newMessages = [...prev];
            newMessages[newMessages.length - 1] = { ...newMessages[newMessages.length - 1], text: cleanedText };
            return newMessages;
        });
    };

    const finalizeUserMessage = () => {
        const cleanedText = currentUserTextRef.current.trim();
        if (cleanedText) {
            setMessages(prev => {
                if (prev.length === 0) return prev;
                const last = prev[prev.length - 1];
                if (last.role === 'user' && last.status !== 'final') {
                    const newMessages = [...prev];
                    newMessages[newMessages.length - 1] = { ...last, status: 'final', text: cleanedText };
                    return newMessages;
                }
                return prev;
            });
            logConversation('user', cleanedText);
        }
        currentUserTextRef.current = '';
    };

    const finalizeAgentMessage = () => {
        const rawText = currentAgentTextRef.current;
        const cleanedText = cleanTranscript(rawText);
        const transferRequested = /\[TRANSFER\]/i.test(rawText);

        if (cleanedText) {
             setMessages(prev => {
                 if (prev.length === 0) return prev;
                 const last = prev[prev.length - 1];
                 if (last.role === 'agent' && last.status !== 'final') {
                     const newMessages = [...prev];
                     newMessages[newMessages.length - 1] = { ...last, status: 'final', text: cleanedText };
                     return newMessages;
                 }
                 return prev;
             });
             logConversation('agent', cleanedText, transferRequested);
        }

        if (transferRequested) {
            console.log('[SovereignAgent] Human handoff requested');
            setHandoffRequested(true);
            if (window.parent !== window) {
                window.parent.postMessage({ type: 'TRANSFER_REQUESTED', payload: { phone: config?.phone_number || '' } }, '*');
            }
        }

        currentAgentTextRef.current = ''; // Reset for next turn
    };

    // The config carries a single-use Live token that must be used within 60 s
    // of being minted. The copy fetched on mount gives the name and language
    // for the header; pressing the mic gets a fresh token whenever that copy
    // is missing, failed, already used, or close to expiring.
    const configRef = useRef({ data: null, at: 0, used: false });
    const connectingRef = useRef(false);
    const [connecting, setConnecting] = useState(false);

    const loadConfig = useCallback(async () => {
        let data;
        try {
            const res = await fetch(`/api/agent/${slug}/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'customer', parent_app_instructions: parentInstructions })
            });
            data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ephemeral_token) {
                data = { ...data, error: data.error || `Request failed (${res.status})`, status: res.status };
            }
        } catch (e) {
            console.error("Failed to load agent config", e);
            data = { error: 'Network error', status: 0 };
        }
        configRef.current = { data, at: Date.now(), used: false };
        setConfig(data);
        return data;
    }, [slug, parentInstructions]);

    useEffect(() => {
        loadConfig();

        // Unmount: release the mic, socket and timers (no state updates needed).
        return () => {
            wsRef.current?.close();
            processorRef.current?.disconnect();
            streamRef.current?.getTracks().forEach((t) => t.stop());
            clearInterval(timerRef.current);
            cancelAnimationFrame(rafRef.current);
        };
    }, [loadConfig]);

    const addMessage = (role, text) => {
        setMessages(prev => [...prev, { id: uuidv4(), role, text, time: new Date() }]);
    };

    const configProblem = (cfg) => {
        if (cfg.status === 404) return 'This assistant is not available right now';
        if (cfg.status === 429) return 'Too many attempts. Try again in a minute';
        return "Couldn't connect. Tap to try again";
    };

    const toggleAgent = async (kickoffText) => {
        if (active) {
            stopAgent();
            return;
        }
        if (connectingRef.current) return;
        connectingRef.current = true;
        setConnecting(true);
        try {
            await startSession(kickoffText);
        } finally {
            connectingRef.current = false;
            setConnecting(false);
        }
    };

    const startSession = async (kickoffText) => {
        kickoffTextRef.current = kickoffText || 'Hello! Begin.';
        setStatus('Connecting...');

        // Initialize Audio Contexts immediately on user gesture
        if (!outputAudioCtxRef.current) {
            outputAudioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
        }
        if (!outAnalyserRef.current) {
            outAnalyserRef.current = outputAudioCtxRef.current.createAnalyser();
            outAnalyserRef.current.fftSize = 512;
            outAnalyserRef.current.connect(outputAudioCtxRef.current.destination);
        }
        if (!audioCtxRef.current) {
            audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
        }
        
        await outputAudioCtxRef.current.resume();
        await audioCtxRef.current.resume();
        setMuted(false);

        let cfg = configRef.current;
        if (!cfg.data || cfg.data.error || cfg.used || Date.now() - cfg.at > 45000) {
            await loadConfig();
            cfg = configRef.current;
        }
        if (cfg.data.error) {
            setStatus(configProblem(cfg.data));
            return;
        }
        configRef.current.used = true;
        const session = cfg.data;

        try {
            streamRef.current = await navigator.mediaDevices.getUserMedia({
                audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true }
            });
        } catch {
            setStatus('Mic Access Denied');
            return;
        }

        const src = audioCtxRef.current.createMediaStreamSource(streamRef.current);
        analyserRef.current = audioCtxRef.current.createAnalyser();
        analyserRef.current.fftSize = 256;
        src.connect(analyserRef.current);

        processorRef.current = audioCtxRef.current.createScriptProcessor(4096, 1, 1);
        src.connect(processorRef.current);
        processorRef.current.connect(audioCtxRef.current.destination);

        // Uses a short-lived, single-use ephemeral token minted server-side —
        // the browser never sees the master Gemini API key. Per the official
        // @google/genai SDK's own Live-connect logic (node_modules/@google/genai
        // .../live.mjs): when the credential is an ephemeral token (resource
        // name "auth_tokens/..."), it must hit the BidiGenerateContentConstrained
        // RPC (not BidiGenerateContent) via `access_token=` (not `key=`), on
        // v1alpha (the API version used to mint the token). Using the plain
        // key/BidiGenerateContent combo with an ephemeral token 400s as
        // "API key not valid"; using access_token against plain
        // BidiGenerateContent 401s as "unregistered caller" — both RPC name
        // and param must change together.
        const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${session.ephemeral_token}`;
        console.log('[SovereignAgent] Connecting WebSocket...');
        const socket = new WebSocket(wsUrl);
        wsRef.current = socket;

        // Track whether setup handshake is complete
        const setupCompleteRef = { current: false };

        // Helper: start streaming mic audio + kick off conversation
        const beginSession = () => {
            setStatus('Listening');
            setActive(true);
            setMessages([]);
            setDuration(0);
            setHandoffRequested(false);
            
            timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
            startMeter();

            // Start streaming mic audio to Gemini
            processorRef.current.onaudioprocess = (e) => {
                if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !setupCompleteRef.current) return;
                const inputData = e.inputBuffer.getChannelData(0);
                
                const pcm16 = new Int16Array(inputData.length);
                for (let i = 0; i < inputData.length; i++) {
                    let s = Math.max(-1, Math.min(1, inputData[i]));
                    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
                }
                
                const buffer = new Uint8Array(pcm16.buffer);
                let binary = '';
                for (let i = 0; i < buffer.byteLength; i++) {
                    binary += String.fromCharCode(buffer[i]);
                }
                
                // Official API format: realtimeInput.audio (not mediaChunks)
                wsRef.current.send(JSON.stringify({
                    realtimeInput: { audio: { mimeType: 'audio/pcm', data: btoa(binary) } }
                }));
            };

            // Kickoff greeting
            console.log('[SovereignAgent] Session ready — sending kickoff...');
            wsRef.current.send(JSON.stringify({
                clientContent: { turns: [{ role: "user", parts: [{ text: kickoffTextRef.current }] }], turnComplete: true }
            }));
        };

        socket.onopen = () => {
            // Step 1: ONLY send the setup message. Do NOT send audio or client content yet.
            // Native audio model ONLY supports responseModalities: ['AUDIO']
            // Text transcripts come via outputAudioTranscription / inputAudioTranscription
            // Note: model/systemInstruction/responseModalities are locked into the
            // ephemeral token server-side (see /api/agent/[slug]/config) — any values
            // sent here for those locked fields are ignored by the API, so we don't
            // need (and never receive) the raw system prompt on the client.
            const setupMsg = {
                setup: {
                    model: session.model,
                    outputAudioTranscription: {},
                    inputAudioTranscription: {}
                }
            };
            console.log('[SovereignAgent] Sending setup message...');
            // Bind to this exact socket instance (not the mutable wsRef) so a
            // stale onopen from a superseded connection attempt can never
            // fire send() against a different, still-CONNECTING socket.
            if (socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify(setupMsg));
            }
        };

        socket.onmessage = async (event) => {
            try {
                let rawData = event.data;
                if (rawData instanceof Blob) {
                    rawData = await rawData.text();
                } else if (rawData instanceof ArrayBuffer) {
                    rawData = new TextDecoder().decode(rawData);
                }
                
                const data = JSON.parse(rawData);

                // Step 2: Wait for setupComplete before doing anything else
                if (data.setupComplete) {
                    console.log('[SovereignAgent] Setup acknowledged by server ✓');
                    setupCompleteRef.current = true;
                    beginSession();
                    return;
                }

                // Ignore any messages before setup is complete
                if (!setupCompleteRef.current) return;

                const serverContent = data.serverContent;
                if (!serverContent) return;

                // Handle agent audio output (modelTurn.parts with inlineData)
                if (serverContent.modelTurn?.parts) {
                    for (const part of serverContent.modelTurn.parts) {
                        if (part.inlineData?.data) {
                            const binaryString = atob(part.inlineData.data);
                            const bytes = new Uint8Array(binaryString.length);
                            for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
                            
                            try {
                                const sampleRate = 24000;
                                const numSamples = bytes.length / 2;
                                const audioBuffer = outputAudioCtxRef.current.createBuffer(1, numSamples, sampleRate);
                                const channelData = audioBuffer.getChannelData(0);
                                const dataView = new DataView(bytes.buffer);
                                
                                for (let i = 0; i < numSamples; i++) {
                                    const int16 = dataView.getInt16(i * 2, true);
                                    channelData[i] = int16 / 32768.0;
                                }

                                const source = outputAudioCtxRef.current.createBufferSource();
                                source.buffer = audioBuffer;
                                source.connect(outAnalyserRef.current || outputAudioCtxRef.current.destination);
                                
                                const currentTime = outputAudioCtxRef.current.currentTime;
                                if (nextAudioTimeRef.current < currentTime) {
                                    nextAudioTimeRef.current = currentTime;
                                }
                                source.start(nextAudioTimeRef.current);
                                nextAudioTimeRef.current += audioBuffer.duration;
                            } catch (e) {
                                console.error("Audio decode error:", e);
                            }
                        }
                    }
                }

                // Handle OUTPUT transcription (what the agent is saying — as text)
                if (serverContent.outputTranscription?.text) {
                    const transcriptChunk = serverContent.outputTranscription.text;
                    updateLastAgentMessage(transcriptChunk);
                }

                // Handle INPUT transcription (what the user said — accumulate into single bubble)
                if (serverContent.inputTranscription?.text) {
                    const userText = serverContent.inputTranscription.text;
                    if (userText.trim()) {
                        updateLastUserMessage(userText);
                    }
                }

                // Handle interruption (user started talking while agent was speaking)
                if (serverContent.interrupted) {
                    console.log('[SovereignAgent] Agent interrupted by user');
                    // Cancel any queued audio
                    nextAudioTimeRef.current = 0;
                    finalizeAgentMessage();
                    finalizeUserMessage();
                }
                
                // When turn completes, finalize + check for [BOOK] tag in the full accumulated text
                if (serverContent.turnComplete) {
                    const fullText = currentAgentTextRef.current;
                    console.log('[SovereignAgent] Turn complete. Full text:', fullText);
                    
                    // Check for booking intent in the complete turn text
                    const bookMatch = fullText.match(/\[BOOK\]\s*(\{.*?\})/s);
                    if (bookMatch) {
                        try {
                            const book_data = JSON.parse(bookMatch[1]);
                            console.log('[SovereignAgent] BOOK intent detected:', book_data);
                            if (window.parent !== window) {
                                window.parent.postMessage({ type: 'BOOK_APPOINTMENT', payload: book_data }, '*');
                                console.log('[SovereignAgent] Sent BOOK_APPOINTMENT to parent window');
                            }
                        } catch(e) {
                            console.error('[SovereignAgent] Failed to parse BOOK tag:', e);
                        }
                    }
                    
                    // Finalize both user and agent bubbles for this turn
                    finalizeUserMessage();
                    finalizeAgentMessage();
                }

            } catch (e) { console.error("[SovereignAgent] Message parse error:", e, event.data); }
        };

        socket.onerror = (err) => {
            console.error('[SovereignAgent] WebSocket error:', err);
        };
        socket.onclose = (event) => {
            console.log('[SovereignAgent] WebSocket closed:', event.code, event.reason);
            const neverStarted = !setupCompleteRef.current;
            setupCompleteRef.current = false;
            // Only tear down if this closing socket is still the active one; a
            // late close from a superseded attempt must not end a newer session.
            // (stopAgent clears wsRef first, so ending a call ourselves skips this.)
            if (wsRef.current === socket) {
                wsRef.current = null;
                stopAgent();
                if (neverStarted) setStatus("Couldn't connect. Tap to try again");
            }
        };
    };

    const stopAgent = () => {
        setActive(false);
        setStatus('Ready');
        if (wsRef.current) wsRef.current.close();
        if (processorRef.current) processorRef.current.disconnect();
        if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        
        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch(e) {}
            recognitionRef.current = null;
        }
        
        wsRef.current = null;
        processorRef.current = null;
        streamRef.current = null;
        timerRef.current = null;
        nextAudioTimeRef.current = 0;

        stopMeter();
    };

    const toggleSound = async () => {
        if (!outputAudioCtxRef.current) {
            outputAudioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
        }
        if (muted) {
            await outputAudioCtxRef.current.resume();
            setMuted(false);
        } else {
            await outputAudioCtxRef.current.suspend();
            setMuted(true);
        }
    };

    // --- Level meter: drives the orb from mic and agent audio ---
    const startMeter = () => {
        cancelAnimationFrame(rafRef.current);
        const mic = new Uint8Array(256);
        const out = new Uint8Array(512);
        const rms = (an, buf) => {
            if (!an) return 0;
            an.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
            return Math.sqrt(sum / buf.length);
        };
        const tick = () => {
            const agent = Math.min(1, rms(outAnalyserRef.current, out) * 5);
            const user = Math.min(1, rms(analyserRef.current, mic) * 4);
            levelRef.current = Math.max(agent, user * 0.45, 0.08);
            if (speakingRef.current) speakingRef.current.textContent = agent > 0.06 ? 'Speaking' : 'Listening';
            rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
    };

    const stopMeter = () => {
        cancelAnimationFrame(rafRef.current);
        levelRef.current = 0;
    };

    const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const isSpanish = (config?.primary_lang || '').toLowerCase().startsWith('es');

    // Auto-scroll chat to bottom when messages update.
    // Guarded against the empty-state mount: scrollIntoView's default
    // block:'center' can't be satisfied inside the (too-short) chat list,
    // so it cascades the scroll attempt up to the outer h-screen container
    // — which still accepts programmatic scrollTop despite overflow-hidden
    // — pushing the header off the top of the viewport on first load.
    // block:'nearest' avoids repositioning anything that's already in view.
    useEffect(() => {
        if (messages.length === 0) return;
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [messages]);

    const examples = EXAMPLE_PROMPTS[isSpanish ? 'es' : 'en'];
    const talking = messages.length > 0;
    const statusTone = active ? 'bg-ok' : /error|denied|couldn|not available|too many/i.test(status) ? 'bg-bad' : connecting ? 'bg-warn' : 'bg-ink-mute';

    return (
        <div className="relative flex h-[100svh] flex-col overflow-hidden bg-canvas text-ink">
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-[18%] h-[70%] w-[140%] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(92,60,230,.16),transparent)]" />

            {/* Top bar */}
            <header className="relative z-10 flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <div className="min-w-0">
                    <h1 className="truncate text-sm font-medium">{config?.business_name || 'Voice assistant'}</h1>
                    <p className="flex items-center gap-1.5 text-[11px] text-ink-mute">
                        <span className={`dot ${statusTone}`} />
                        {active ? <span ref={speakingRef}>Listening</span> : status === 'Ready' ? (isSpanish ? 'Listo para hablar' : 'Ready to talk') : status}
                        {active && <span className="font-mono num">· {formatTime(duration)}</span>}
                    </p>
                </div>
                <button onClick={toggleSound} className="btn btn-ghost btn-icon" aria-label={muted ? 'Turn sound on' : 'Mute'}>
                    {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
            </header>

            {/* Orb + transcript */}
            <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
                <div className={`mx-auto shrink-0 transition-[width,margin] duration-500 ${talking ? 'mt-3 w-[112px]' : 'mt-[6vh] w-[min(62vw,250px)]'}`}>
                    <Orb levelRef={levelRef} follow={false} label="Voice assistant" />
                </div>

                {!talking ? (
                    <div className="mx-auto max-w-sm pb-6 text-center animate-fade">
                        <p className="display text-[1.7rem] leading-tight">{isSpanish ? '¿En qué le ayudo?' : 'How can I help?'}</p>
                        <p className="mt-1.5 text-sm text-ink-mute">{isSpanish ? 'Toque el micrófono o elija una pregunta.' : 'Tap the microphone, or pick a question.'}</p>
                        {!active && (
                            <div className="mt-5 flex flex-wrap justify-center gap-2">
                                {examples.map((p) => (
                                    <button key={p.text} onClick={() => toggleAgent(p.text)} className="btn btn-secondary btn-sm">
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 py-4">
                        {messages.map((m) => {
                            const mine = m.role === 'customer' || m.role === 'user';
                            return (
                                <div key={m.id} className={`flex max-w-[85%] flex-col animate-rise ${mine ? 'items-end self-end' : 'items-start self-start'}`}>
                                    <div
                                        className={`rounded-2xl px-3.5 py-2.5 text-[0.9rem] leading-relaxed ${
                                            mine ? 'rounded-tr-md bg-white/[0.07] text-ink' : 'rounded-tl-md border border-violet/20 bg-violet/[0.08] text-ink'
                                        }`}
                                    >
                                        {m.text}
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={chatEndRef} />
                    </div>
                )}
            </main>

            {/* Human handoff */}
            {handoffRequested && (
                <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 border-t border-warn/20 bg-warn/[0.07] px-4 py-2.5 text-center text-xs text-warn">
                    <span>{isSpanish ? 'Nuestro equipo le dará seguimiento.' : 'Our team will follow up on this conversation.'}</span>
                    {config?.phone_number && (
                        <a href={`tel:${config.phone_number}`} className="font-semibold underline underline-offset-2">
                            {isSpanish ? 'Llamar' : 'Call'} {config.phone_number}
                        </a>
                    )}
                </div>
            )}

            {/* Controls */}
            <footer className="relative z-10 flex flex-col items-center justify-center gap-2 border-t border-line px-4 py-4">
                <button
                    onClick={() => toggleAgent()}
                    disabled={connecting}
                    aria-label={active ? 'End conversation' : 'Start talking'}
                    className={`relative grid place-items-center rounded-full transition-[transform,background-color,width,height] duration-300 active:scale-95 ${
                        active
                            ? 'h-12 w-12 border border-bad/30 bg-bad/15 text-bad hover:bg-bad/25'
                            : 'h-16 w-16 bg-[linear-gradient(180deg,#8f6dff,#6c4ef2)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.25),0_14px_30px_-12px_rgba(76,44,190,.9)] hover:scale-105'
                    }`}
                >
                    {active ? <PhoneOff size={18} /> : connecting ? <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Mic size={26} />}
                </button>
                <span className="text-[11px] text-ink-mute">{active ? (isSpanish ? 'Toque para terminar' : 'Tap to end') : connecting ? (isSpanish ? 'Conectando…' : 'Connecting…') : isSpanish ? 'Toque para hablar' : 'Tap to talk'}</span>
            </footer>
        </div>
    );
}

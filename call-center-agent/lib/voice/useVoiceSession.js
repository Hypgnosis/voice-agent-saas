'use client';
// ═══════════════════════════════════════════════════════════════════════════
// VOICE SESSION — one live conversation with an agent (Gemini Live).
// Voice is an upgrade, not a requirement: a session can run in text mode
// (the visitor types, the agent answers out loud and in the transcript), and
// a voice session whose microphone is refused carries on in text mode.
//
// The config endpoint mints a single-use Live token that must be used within
// 60 s, so a fresh one is fetched whenever the cached copy is missing,
// failed, used, older than 45 s, or was minted for different instructions.
// Used by the embed widget (VoiceAgent) and the landing page demo.
// ═══════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useRef, useState } from 'react';

const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export function cleanTranscript(text) {
    if (!text) return '';
    return text
        .replace(/<thought>[\s\S]*?(?:<\/thought>|$)/gi, '')
        .replace(/\b(?:Thought|Thinking):\s*.+?(?=\n|$)/gi, '')
        .replace(/\[(EN|ES|FR|PT)\]/gi, '')
        .replace(/\[BOOK\]\s*(\{.*?\})?/gs, '')
        .replace(/\[TRANSFER\]/gi, '')
        .trim();
}

// status codes (UIs translate them): ready | connecting | live | mic-denied |
// unavailable | rate-limited | failed
// `lang` ('es' | 'en'): the page's language, so the agent opens in it.
export function useVoiceSession({ slug, parentInstructions = '', kickoff = 'Hello! Begin.', prefetch = false, channel = 'iframe', lang = '' }) {
    const [config, setConfig] = useState(null);
    const [active, setActive] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [mode, setMode] = useState('text');
    const [status, setStatus] = useState('ready');
    const [messages, setMessages] = useState([]);
    const [duration, setDuration] = useState(0);
    const [muted, setMuted] = useState(false);
    const [speaking, setSpeaking] = useState(false);
    const [handoff, setHandoff] = useState(false);

    const levelRef = useRef(0);
    const wsRef = useRef(null);
    const micCtxRef = useRef(null);
    const outCtxRef = useRef(null);
    const outAnalyserRef = useRef(null);
    const micAnalyserRef = useRef(null);
    const streamRef = useRef(null);
    const processorRef = useRef(null);
    const nextTimeRef = useRef(0);
    const timerRef = useRef(null);
    const rafRef = useRef(0);
    const setupDoneRef = useRef(false);
    const agentTextRef = useRef('');
    const userTextRef = useRef('');
    const configRef = useRef({ data: null, at: 0, used: false, instructions: '', lang: '' });
    const activeRef = useRef(false);
    const connectingRef = useRef(false);
    const speakingRef = useRef(false);
    const instructionsRef = useRef(parentInstructions);

    const log = useCallback(async (role, text, escalated = false) => {
        if (!text?.trim()) return;
        try {
            await fetch(`/api/agent/${slug}/log`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ role, text, channel, ...(escalated ? { escalated: true } : {}) }),
            });
        } catch (e) { console.error('[Reysponde] log failed', e); }
    }, [slug, channel]);

    const loadConfig = useCallback(async (instructions) => {
        let data;
        try {
            const res = await fetch(`/api/agent/${slug}/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'customer', parent_app_instructions: instructions || '', ...(lang ? { lang } : {}) }),
            });
            data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ephemeral_token) data = { ...data, error: data.error || `Request failed (${res.status})`, status: res.status };
        } catch (e) {
            console.error('[Reysponde] config failed', e);
            data = { error: 'Network error', status: 0 };
        }
        configRef.current = { data, at: Date.now(), used: false, instructions: instructions || '', lang };
        setConfig(data);
        return data;
    }, [slug, lang]);

    useEffect(() => {
        if (prefetch) loadConfig(parentInstructions);
    }, [prefetch, loadConfig, parentInstructions]);

    // ── transcript helpers ─────────────────────────────────────────────
    const upsertLast = (role, text) => {
        setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (!last || last.role !== role || last.final) return [...prev, { id: newId(), role, text, time: Date.now() }];
            const next = prev.slice();
            next[next.length - 1] = { ...last, text };
            return next;
        });
    };
    const finalizeLast = (role, text) => {
        setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (!last || last.role !== role || last.final) return prev;
            const next = prev.slice();
            next[next.length - 1] = { ...last, text, final: true };
            return next;
        });
    };
    const finalizeUser = () => {
        const text = userTextRef.current.trim();
        if (text) { finalizeLast('user', text); log('user', text); }
        userTextRef.current = '';
    };
    const finalizeAgent = () => {
        const raw = agentTextRef.current;
        const text = cleanTranscript(raw);
        const transfer = /\[TRANSFER\]/i.test(raw);
        if (text) { finalizeLast('agent', text); log('agent', text, transfer); }
        if (transfer) {
            setHandoff(true);
            if (window.parent !== window) window.parent.postMessage({ type: 'TRANSFER_REQUESTED', payload: { phone: configRef.current.data?.phone_number || '' } }, '*');
        }
        agentTextRef.current = '';
    };

    // ── audio ──────────────────────────────────────────────────────────
    const ensureOutput = () => {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!outCtxRef.current) outCtxRef.current = new AC({ sampleRate: 24000 });
        if (!outAnalyserRef.current) {
            outAnalyserRef.current = outCtxRef.current.createAnalyser();
            outAnalyserRef.current.fftSize = 512;
            outAnalyserRef.current.connect(outCtxRef.current.destination);
        }
        return outCtxRef.current.resume().catch(() => {});
    };

    const playPcm = (b64) => {
        const ctx = outCtxRef.current;
        if (!ctx) return;
        try {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const n = bytes.length / 2;
            const buf = ctx.createBuffer(1, n, 24000);
            const ch = buf.getChannelData(0);
            const dv = new DataView(bytes.buffer);
            for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(outAnalyserRef.current || ctx.destination);
            if (nextTimeRef.current < ctx.currentTime) nextTimeRef.current = ctx.currentTime;
            src.start(nextTimeRef.current);
            nextTimeRef.current += buf.duration;
        } catch (e) { console.error('[Reysponde] audio decode', e); }
    };

    const attachMic = async () => {
        try {
            streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true } });
        } catch {
            return false;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!micCtxRef.current) micCtxRef.current = new AC({ sampleRate: 16000 });
        await micCtxRef.current.resume().catch(() => {});
        const src = micCtxRef.current.createMediaStreamSource(streamRef.current);
        micAnalyserRef.current = micCtxRef.current.createAnalyser();
        micAnalyserRef.current.fftSize = 256;
        src.connect(micAnalyserRef.current);
        processorRef.current = micCtxRef.current.createScriptProcessor(4096, 1, 1);
        src.connect(processorRef.current);
        processorRef.current.connect(micCtxRef.current.destination);
        processorRef.current.onaudioprocess = (e) => {
            const ws = wsRef.current;
            if (!ws || ws.readyState !== WebSocket.OPEN || !setupDoneRef.current) return;
            const input = e.inputBuffer.getChannelData(0);
            const pcm = new Int16Array(input.length);
            for (let i = 0; i < input.length; i++) {
                const s = Math.max(-1, Math.min(1, input[i]));
                pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
            }
            const bytes = new Uint8Array(pcm.buffer);
            let bin = '';
            for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
            ws.send(JSON.stringify({ realtimeInput: { audio: { mimeType: 'audio/pcm', data: btoa(bin) } } }));
        };
        return true;
    };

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
            const user = Math.min(1, rms(micAnalyserRef.current, mic) * 4);
            levelRef.current = Math.max(agent, user * 0.45, 0.08);
            const isSpeaking = agent > 0.06;
            if (isSpeaking !== speakingRef.current) { speakingRef.current = isSpeaking; setSpeaking(isSpeaking); }
            rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
    };

    // ── lifecycle ──────────────────────────────────────────────────────
    const stop = useCallback(() => {
        activeRef.current = false;
        setActive(false);
        setStatus((s) => (s === 'live' ? 'ready' : s));
        const ws = wsRef.current;
        wsRef.current = null;
        if (ws) ws.close();
        processorRef.current?.disconnect();
        streamRef.current?.getTracks().forEach((t) => t.stop());
        clearInterval(timerRef.current);
        cancelAnimationFrame(rafRef.current);
        processorRef.current = null;
        streamRef.current = null;
        micAnalyserRef.current = null;
        timerRef.current = null;
        nextTimeRef.current = 0;
        levelRef.current = 0;
        agentTextRef.current = '';
        userTextRef.current = '';
        speakingRef.current = false;
        setSpeaking(false);
    }, []);

    const sendTurn = (text) => {
        wsRef.current?.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } }));
    };

    const start = useCallback(async ({ voice = true, text = '', instructions } = {}) => {
        if (activeRef.current || connectingRef.current) return;
        connectingRef.current = true;
        setConnecting(true);
        setStatus('connecting');
        setHandoff(false);
        try {
            const outReady = ensureOutput(); // created inside the click, before any await
            await outReady;
            setMuted(false);

            const wanted = instructions ?? instructionsRef.current ?? '';
            instructionsRef.current = wanted;
            let cfg = configRef.current;
            if (!cfg.data || cfg.data.error || cfg.used || Date.now() - cfg.at > 45000 || cfg.instructions !== wanted || cfg.lang !== lang) {
                await loadConfig(wanted);
                cfg = configRef.current;
            }
            if (cfg.data.error) {
                setStatus(cfg.data.status === 404 ? 'unavailable' : cfg.data.status === 429 ? 'rate-limited' : 'failed');
                return;
            }
            configRef.current.used = true;
            const session = cfg.data;

            let micOk = false;
            if (voice) micOk = await attachMic();
            setMode(micOk ? 'voice' : 'text');

            const socket = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${session.ephemeral_token}`);
            wsRef.current = socket;
            setupDoneRef.current = false;

            await new Promise((resolve) => {
                let settled = false;
                // A connection that never finishes its handshake shouldn't spin forever.
                const giveUp = setTimeout(() => { if (!setupDoneRef.current && wsRef.current === socket) socket.close(); }, 12000);
                const done = () => { clearTimeout(giveUp); if (!settled) { settled = true; resolve(); } };
                socket.onopen = () => {
                    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ setup: { model: session.model, outputAudioTranscription: {}, inputAudioTranscription: {} } }));
                };
                socket.onmessage = async (event) => {
                    try {
                        let raw = event.data;
                        if (raw instanceof Blob) raw = await raw.text();
                        else if (raw instanceof ArrayBuffer) raw = new TextDecoder().decode(raw);
                        const data = JSON.parse(raw);
                        if (data.setupComplete) {
                            setupDoneRef.current = true;
                            agentTextRef.current = '';
                            userTextRef.current = '';
                            activeRef.current = true;
                            setActive(true);
                            setStatus(voice && !micOk ? 'mic-denied' : 'live');
                            setMessages([]);
                            setDuration(0);
                            clearInterval(timerRef.current);
                            timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
                            startMeter();
                            if (text) {
                                setMessages([{ id: newId(), role: 'user', text, time: Date.now(), final: true }]);
                                log('user', text);
                                sendTurn(text);
                            } else {
                                sendTurn(kickoff);
                            }
                            done();
                            return;
                        }
                        if (!setupDoneRef.current) return;
                        const sc = data.serverContent;
                        if (!sc) return;
                        if (sc.modelTurn?.parts) for (const part of sc.modelTurn.parts) if (part.inlineData?.data) playPcm(part.inlineData.data);
                        if (sc.outputTranscription?.text) {
                            agentTextRef.current += sc.outputTranscription.text;
                            upsertLast('agent', cleanTranscript(agentTextRef.current));
                        }
                        if (sc.inputTranscription?.text?.trim()) {
                            userTextRef.current += sc.inputTranscription.text;
                            upsertLast('user', userTextRef.current.trim());
                        }
                        if (sc.interrupted) {
                            nextTimeRef.current = 0;
                            finalizeAgent();
                            finalizeUser();
                        }
                        if (sc.turnComplete) {
                            const m = agentTextRef.current.match(/\[BOOK\]\s*(\{.*?\})/s);
                            if (m && window.parent !== window) {
                                try { window.parent.postMessage({ type: 'BOOK_APPOINTMENT', payload: JSON.parse(m[1]) }, '*'); } catch { /* malformed tag */ }
                            }
                            finalizeUser();
                            finalizeAgent();
                        }
                    } catch (e) { console.error('[Reysponde] message parse error', e); }
                };
                socket.onerror = (e) => console.error('[Reysponde] socket error', e);
                socket.onclose = (event) => {
                    console.log('[Reysponde] socket closed', event.code, event.reason);
                    const neverStarted = !setupDoneRef.current;
                    setupDoneRef.current = false;
                    if (wsRef.current === socket) {
                        stop();
                        if (neverStarted) setStatus('failed');
                    }
                    done();
                };
            });
        } finally {
            connectingRef.current = false;
            setConnecting(false);
        }
        // The transcript helpers only touch refs and state setters, so they never go stale.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kickoff, lang, loadConfig, log, stop]);

    const sendText = useCallback((text, opts = {}) => {
        const t = String(text || '').trim();
        if (!t) return;
        if (!activeRef.current) { start({ voice: false, text: t, ...opts }); return; }
        // Close the answer in progress so the next reply starts its own bubble.
        if (agentTextRef.current) finalizeAgent();
        setMessages((prev) => [...prev, { id: newId(), role: 'user', text: t, time: Date.now(), final: true }]);
        log('user', t);
        sendTurn(t);
        // finalizeAgent only touches refs and state setters
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [start, log]);

    const enableVoice = useCallback(async () => {
        if (!activeRef.current || streamRef.current) return true;
        const ok = await attachMic();
        if (ok) { setMode('voice'); setStatus('live'); } else setStatus('mic-denied');
        return ok;
    }, []);

    const toggleSound = useCallback(async () => {
        const ctx = outCtxRef.current;
        if (!ctx) { setMuted((m) => !m); return; }
        if (ctx.state === 'suspended') { await ctx.resume(); setMuted(false); } else { await ctx.suspend(); setMuted(true); }
    }, []);

    const reset = useCallback(() => { stop(); setMessages([]); setStatus('ready'); setHandoff(false); }, [stop]);

    useEffect(() => () => {
        wsRef.current?.close();
        processorRef.current?.disconnect();
        streamRef.current?.getTracks().forEach((t) => t.stop());
        clearInterval(timerRef.current);
        cancelAnimationFrame(rafRef.current);
    }, []);

    return { config, active, connecting, mode, status, messages, duration, muted, speaking, handoff, levelRef, start, stop, sendText, enableVoice, toggleSound, reset };
}

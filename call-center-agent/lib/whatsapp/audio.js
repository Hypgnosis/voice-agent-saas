// Turns Gemini TTS output (raw 16-bit PCM, 24 kHz, mono) into a file
// WhatsApp accepts. OGG/Opus shows up as a voice note in the chat; MP3 is the
// fallback if this ffmpeg build can't encode Opus.

import { spawn } from 'node:child_process';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';

function transcode(pcm, args) {
    return new Promise((resolve, reject) => {
        const proc = spawn(ffmpegInstaller.path, [
            '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', ...args, 'pipe:1',
        ]);
        const out = [];
        let err = '';
        proc.stdout.on('data', (c) => out.push(c));
        proc.stderr.on('data', (c) => { err += c; });
        proc.on('error', reject);
        proc.on('close', (code) => (code === 0 && out.length ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg: ${err.slice(0, 200) || `exit ${code}`}`))));
        proc.stdin.on('error', () => {});
        proc.stdin.end(pcm);
    });
}

export async function pcmToWhatsAppAudio(pcm) {
    try {
        const ogg = await transcode(pcm, ['-c:a', 'libopus', '-b:a', '32k', '-f', 'ogg']);
        return { buffer: ogg, mimeType: 'audio/ogg', fileName: 'reply.ogg' };
    } catch (e) {
        console.warn('Opus encode failed, falling back to MP3:', e.message);
        const mp3 = await transcode(pcm, ['-f', 'mp3']);
        return { buffer: mp3, mimeType: 'audio/mpeg', fileName: 'reply.mp3' };
    }
}

#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// FLOW RENDER WORKER — renders website photos with Nano Banana 3 in Google Flow
// ═══════════════════════════════════════════════════════════════════════════
// Runs on the studio computer, next to flow-mcp's Flow Studio. It takes queued
// photo requests from Firestore (site_render_jobs), renders each one in the
// open Google Flow project through Flow Studio's local API, shrinks the result
// for the web, stores it in Firestore (site_assets) and fills in the site's photo.
//
// Needs, on this computer:
//   1. The Flow Chrome window signed in with a Flow project open
//      (flow-mcp: `node dist/login.js`).
//   2. Flow Studio running (flow-mcp: `node dist/studio.js`), which owns that
//      window and listens on 127.0.0.1:8787.
//   3. call-center-agent/.env.local with the Firebase admin credentials.
// Then, from the call-center-agent folder:  node tools/flow-render-worker.mjs
//
// Don't use the Flow Chrome window by hand while renders are running.
// ═══════════════════════════════════════════════════════════════════════════

import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { homedir, hostname, tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import admin from 'firebase-admin';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';

const APP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = join(APP_DIR, '.env.local');
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const FLOW_PORT = Number(process.env.FLOW_MCP_PORT ?? 8787);
const FLOW_HOME = process.env.FLOW_MCP_HOME ?? join(homedir(), '.flow-mcp');
const FLOW_BASE = `http://127.0.0.1:${FLOW_PORT}`;
const FLOW_FOLDER = 'TalkingSites';
const FLOW_MODEL = process.env.FLOW_IMAGE_MODEL || 'Nano Banana 3';
const JOBS = 'site_render_jobs';
const POLL_MS = 10_000;
const HEARTBEAT_MS = 30_000;
const RENDER_TIMEOUT_MS = 15 * 60_000;
const MAX_WIDTH = 1920;
const MAX_ASSET_BYTES = 900_000;
const WORKER_ID = `${hostname()}:${process.pid}`;
const ONCE = process.argv.includes('--once');
const run = promisify(execFile);

function log(...args) {
    console.log(new Date().toISOString().slice(11, 19), ...args);
}

// ─── Firebase ───────────────────────────────────────────────────────────────
for (const key of ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY']) {
    if (!process.env[key]) {
        console.error(`Missing ${key} (looked in ${ENV_FILE}).`);
        process.exit(1);
    }
}
admin.initializeApp({
    credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
});
const db = admin.firestore();

// ─── Flow Studio API ────────────────────────────────────────────────────────
function flowToken() {
    const file = join(FLOW_HOME, 'token');
    return existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
}

async function flow(method, body, timeoutMs = 120_000) {
    const res = await fetch(`${FLOW_BASE}/api/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-flow-token': flowToken() },
        body: JSON.stringify(body ?? {}),
        signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Flow Studio answered ${res.status}`);
    return data;
}

// Ready = Studio answers, its token works, and Flow is signed in with a project open.
async function flowReady() {
    try {
        const health = await fetch(`${FLOW_BASE}/api/health`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json());
        if (health?.name !== 'flow-mcp') return { ready: false, why: 'Flow Studio is not running on this computer.' };
        const status = await flow('status', { detailed: false }, 30_000);
        if (!status?.flow?.signedIn) return { ready: false, why: 'The Flow Chrome window is not signed in.' };
        if (!status?.flow?.inProject) return { ready: false, why: 'Open a project in the Flow Chrome window.' };
        return { ready: true };
    } catch (e) {
        return { ready: false, why: `Flow Studio is not reachable (${e.message}).` };
    }
}

async function renderInFlow(job) {
    const queued = await flow('generate', {
        project: FLOW_FOLDER,
        scenes: [{
            type: 'image',
            model: FLOW_MODEL,
            aspect_ratio: job.aspect_ratio || '16:9',
            prompt: job.prompt,
            max_credits: 0,
            retries: 1,
        }],
    });
    const flowJobId = queued?.jobs?.[0]?.id;
    if (!flowJobId) throw new Error('Flow Studio did not accept the render.');
    const deadline = Date.now() + RENDER_TIMEOUT_MS;
    while (Date.now() < deadline) {
        const out = await flow('wait', { job_ids: [flowJobId], timeout_seconds: 60 }, 90_000);
        const j = out?.jobs?.find((x) => x.id === flowJobId);
        if (out?.finished && j) {
            if (j.status === 'done' && j.files?.length) return j.files[0];
            throw new Error(j.error ? String(j.error).split('\n')[0].slice(0, 300) : `Flow finished with status ${j.status}.`);
        }
    }
    throw new Error('Flow took longer than 15 minutes.');
}

// ─── Image post-processing and storage ──────────────────────────────────────
// Same format as lib/sites/assets.js: a web JPEG under 900 KB kept as bytes
// in site_assets/{uuid} (the Firebase project has no Storage bucket).
async function webJpeg(file) {
    const out = join(tmpdir(), `site-render-${randomUUID()}.jpg`);
    try {
        for (const [width, q] of [[MAX_WIDTH, 4], [1600, 5], [1600, 8], [1280, 10]]) {
            await run(ffmpegInstaller.path, ['-y', '-loglevel', 'error', '-i', file, '-vf', `scale='min(${width},iw)':-2`, '-q:v', String(q), out]);
            const buffer = readFileSync(out);
            if (buffer.length <= MAX_ASSET_BYTES) return buffer;
        }
        throw new Error('Could not compress the photo enough.');
    } finally {
        if (existsSync(out)) unlinkSync(out);
    }
}

// Cut-outs: key out the flat green background and soften the alpha edge by a
// pixel (same chain as lib/sites/assets.js cutoutFilter), saved as WebP.
function cutoutFilter(maxWidth) {
    return `[0:v]scale='min(${maxWidth},iw)':-2,format=rgba,chromakey=0x00FF00:0.22:0.04,split[c][a];[a]alphaextract,erosion,gblur=sigma=0.7[m];[c][m]alphamerge`;
}

async function webCutout(file) {
    const out = join(tmpdir(), `site-cutout-${randomUUID()}.webp`);
    try {
        for (const [width, q] of [[1400, 85], [1200, 75], [1000, 65]]) {
            await run(ffmpegInstaller.path, ['-y', '-loglevel', 'error', '-i', file, '-filter_complex', cutoutFilter(width), '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(q), '-pix_fmt', 'yuva420p', out]);
            const buffer = readFileSync(out);
            if (buffer.length <= MAX_ASSET_BYTES) return buffer;
        }
        throw new Error('Could not compress the cut-out enough.');
    } finally {
        if (existsSync(out)) unlinkSync(out);
    }
}

async function saveAsset(businessId, buffer, cutout) {
    const id = randomUUID();
    await db.collection('site_assets').doc(id).set({
        business_id: businessId,
        mime: cutout ? 'image/webp' : 'image/jpeg',
        bytes: buffer.length,
        data: buffer,
        created_at: new Date().toISOString(),
    });
    return `/api/sites/assets/${encodeURIComponent(businessId)}/${id}.${cutout ? 'webp' : 'jpg'}`;
}

// ─── Job lifecycle ──────────────────────────────────────────────────────────
async function claim(ref) {
    return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists || snap.data().status !== 'queued') return null;
        tx.update(ref, { status: 'working', worker: WORKER_ID, started_at: new Date().toISOString() });
        return snap.data();
    });
}

// Updates the site's slot only if this job is still the latest request for it.
async function finishOnSite(job, jobId, patch) {
    const siteRef = db.collection('sites').doc(job.business_id);
    await db.runTransaction(async (tx) => {
        const site = await tx.get(siteRef);
        const current = site.exists ? site.data().image_jobs?.[job.slot] : null;
        if (current?.id !== jobId) return;
        const update = { [`image_jobs.${job.slot}`]: { id: jobId, ...patch.job, at: new Date().toISOString() }, updated_at: new Date().toISOString() };
        if (patch.url) update[`images.${job.slot}`] = patch.url;
        tx.update(siteRef, update);
    });
}

async function processJob(doc) {
    const job = await claim(doc.ref);
    if (!job) return;
    log(`render ${doc.id} · ${job.slot} (${job.aspect_ratio}) for business ${job.business_id}`);
    await finishOnSite(job, doc.id, { job: { status: 'working', error: '' } });
    try {
        const file = await renderInFlow(job);
        const buffer = job.cutout ? await webCutout(file) : await webJpeg(file);
        const url = await saveAsset(job.business_id, buffer, Boolean(job.cutout));
        await doc.ref.update({ status: 'done', url, finished_at: new Date().toISOString() });
        await finishOnSite(job, doc.id, { url, job: { status: 'done', error: '' } });
        log(`done ${doc.id} → ${url} (${Math.round(buffer.length / 1024)} KB)`);
    } catch (e) {
        const error = String(e.message || e).slice(0, 300);
        await doc.ref.update({ status: 'failed', error, finished_at: new Date().toISOString() });
        await finishOnSite(job, doc.id, { job: { status: 'failed', error } });
        log(`failed ${doc.id}: ${error}`);
    }
}

// Jobs left "working" by a worker that died are put back in the queue.
async function requeueStale() {
    const snap = await db.collection(JOBS).where('status', '==', 'working').get();
    const cutoff = Date.now() - RENDER_TIMEOUT_MS - 60_000;
    for (const d of snap.docs) {
        if (Date.parse(d.data().started_at || 0) < cutoff) {
            await d.ref.update({ status: 'queued', worker: admin.firestore.FieldValue.delete() });
            log(`re-queued stale job ${d.id}`);
        }
    }
}

let lastBeat = 0;
let lastWhy = '';
async function heartbeat(ready) {
    if (Date.now() - lastBeat < HEARTBEAT_MS) return;
    lastBeat = Date.now();
    await db.collection('system').doc('flow_render_worker').set({
        last_seen: new Date().toISOString(), worker: WORKER_ID, flow_ready: ready.ready, why: ready.why || '', model: FLOW_MODEL,
    });
}

async function loop() {
    log(`Flow render worker ${WORKER_ID} · model "${FLOW_MODEL}" · Flow Studio ${FLOW_BASE}`);
    await requeueStale().catch((e) => log('stale check failed:', e.message));
    let ready = { ready: false, why: 'not checked yet' };
    let lastCheck = 0;
    for (;;) {
        try {
            const snap = await db.collection(JOBS).where('status', '==', 'queued').limit(10).get();
            // Ask Flow Studio about the browser only when there is work, or once a minute for the heartbeat.
            if (snap.size || Date.now() - lastCheck > 60_000) {
                ready = await flowReady();
                lastCheck = Date.now();
                if (!ready.ready && ready.why !== lastWhy) log(`waiting: ${ready.why}`);
                if (ready.ready && lastWhy) log('Flow is ready');
                lastWhy = ready.ready ? '' : ready.why;
            }
            await heartbeat(ready).catch((e) => log('heartbeat failed:', e.message));
            if (ready.ready && snap.size) {
                const docs = snap.docs.sort((a, b) => String(a.data().created_at).localeCompare(String(b.data().created_at)));
                // One at a time: Flow drives a single browser tab.
                for (const d of docs) {
                    await processJob(d);
                    lastBeat = 0;
                    await heartbeat(ready).catch(() => {});
                }
            }
        } catch (e) {
            log('loop error:', e.message);
        }
        // --once: process what is queued now, then exit (for testing).
        if (ONCE && ready.ready) return;
        await new Promise((r) => setTimeout(r, POLL_MS));
    }
}

loop().then(() => process.exit(0), (e) => {
    console.error('Worker stopped:', e);
    process.exit(1);
});

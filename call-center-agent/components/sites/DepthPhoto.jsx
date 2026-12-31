'use client';
// ═══════════════════════════════════════════════════════════════════════════
// DEPTH PHOTO — a real photo the camera moves inside, in 3D.
// Each photo has a depth map (white = near, black = far) made once when the
// photo is saved. A tiny WebGL shader shifts near and far parts of the photo
// by different amounts as the pointer moves and the page scrolls, and dollies
// in as the visitor scrolls through the scene, so the place has real depth:
// fronds slide past the house, a corridor opens up.
//
// The plain <img> is always rendered first (fast first paint, crawlers, no
// JS) and stays as the fallback: no WebGL, reduced motion, a lost context or
// a missing depth map all simply leave the photo as it is.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';

const VERTEX = `
attribute vec2 a;
varying vec2 v;
void main() { v = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5); gl_Position = vec4(a, 0.0, 1.0); }`;

// q = where to sample so that a point at depth d appears shifted by the
// camera offset and scaled by the dolly; solved by a few fixed-point steps.
const FRAGMENT = `
precision mediump float;
varying vec2 v;
uniform sampler2D photo;
uniform sampler2D depth;
uniform vec2 cover;
uniform vec2 offset;
uniform float zoom;
uniform float dolly;
uniform float focus;
void main() {
  vec2 uv = (v - 0.5) * cover / zoom + 0.5;
  vec2 q = uv;
  for (int i = 0; i < 6; i++) {
    float d = texture2D(depth, q).r - focus;
    q = 0.5 + (uv - 0.5) * (1.0 - dolly * d) + offset * d;
  }
  gl_FragColor = texture2D(photo, clamp(q, 0.002, 0.998));
}`;

function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

function texture(gl, unit, img) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    return tex;
}

// One shared pointer for every depth photo on the page.
const pointer = { x: 0, y: 0, listening: false };
function listenPointer() {
    if (pointer.listening || typeof window === 'undefined') return;
    pointer.listening = true;
    window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
}

// strength: how far the camera moves (1 = default). focus: the depth that
// stays still (0.5 = middle distance), so both near and far parts move.
export default function DepthPhoto({ src, depth, alt = '', strength = 1, focus = 0.45, priority = false }) {
    const wrapRef = useRef(null);
    const canvasRef = useRef(null);
    const [live, setLive] = useState(false);

    useEffect(() => {
        const wrap = wrapRef.current;
        const canvas = canvasRef.current;
        if (!wrap || !canvas || !src || !depth) return undefined;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
        const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' });
        if (!gl) return undefined;

        let disposed = false;
        let raf = 0;
        let visible = false;
        let ready = false;
        let size = [0, 0];
        let aspect = 16 / 9;
        const cam = { x: 0, y: 0, s: 0 };
        const scene = wrap.closest('[data-scene]');
        const touch = window.matchMedia('(hover: none)').matches;
        const k = 0.034 * strength;
        listenPointer();

        let prog;
        let loc;
        try {
            prog = gl.createProgram();
            gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERTEX));
            gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
            gl.linkProgram(prog);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return undefined;
            gl.useProgram(prog);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const a = gl.getAttribLocation(prog, 'a');
            gl.enableVertexAttribArray(a);
            gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
            loc = Object.fromEntries(['photo', 'depth', 'cover', 'offset', 'zoom', 'dolly', 'focus'].map((n) => [n, gl.getUniformLocation(prog, n)]));
        } catch {
            return undefined;
        }

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.25 : 1.6);
            const w = Math.max(1, Math.round(wrap.clientWidth * dpr));
            const h = Math.max(1, Math.round(wrap.clientHeight * dpr));
            if (w !== size[0] || h !== size[1]) {
                size = [w, h];
                canvas.width = w;
                canvas.height = h;
                gl.viewport(0, 0, w, h);
            }
        };

        // How far the visitor is through this scene: the pinned scenes
        // publish --p; elsewhere (phones) it comes from the scene's position.
        const progress = () => {
            const pinned = scene ? parseFloat(scene.style.getPropertyValue('--p')) : NaN;
            if (pinned > 0) return pinned;
            const r = wrap.getBoundingClientRect();
            const vh = window.innerHeight || 1;
            return Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height) - 0.25) * 1.6);
        };

        const draw = (now) => {
            raf = 0;
            if (disposed || !visible || !ready) return;
            resize();
            const t = now / 1000;
            // Idle drift keeps the place breathing on phones and still mice.
            const tx = (touch ? 0 : pointer.x * 0.75) + Math.sin(t * 0.35) * 0.32;
            const ty = (touch ? 0 : pointer.y * 0.5) + Math.cos(t * 0.27) * 0.2;
            cam.x += (tx - cam.x) * 0.05;
            cam.y += (ty - cam.y) * 0.05;
            cam.s += (progress() - cam.s) * 0.12;
            const ca = size[0] / size[1];
            const cover = ca > aspect ? [1, aspect / ca] : [ca / aspect, 1];
            gl.uniform2f(loc.cover, cover[0], cover[1]);
            gl.uniform2f(loc.offset, cam.x * k, (cam.y + cam.s * 0.9) * k * 0.8);
            gl.uniform1f(loc.zoom, 1.09 + cam.s * 0.05);
            gl.uniform1f(loc.dolly, 0.05 + cam.s * 0.14);
            gl.uniform1f(loc.focus, focus);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            raf = requestAnimationFrame(draw);
        };
        const kick = () => { if (!raf && visible && ready && !disposed) raf = requestAnimationFrame(draw); };

        const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; kick(); }, { rootMargin: '120px' });
        io.observe(wrap);
        const onVisibility = () => { visible = !document.hidden && wrap.getBoundingClientRect().bottom > 0; kick(); };
        document.addEventListener('visibilitychange', onVisibility);
        const onLost = (e) => { e.preventDefault(); disposed = true; setLive(false); };
        canvas.addEventListener('webglcontextlost', onLost);

        Promise.all([loadImage(src), loadImage(depth)]).then(([photo, map]) => {
            if (disposed) return;
            aspect = photo.naturalWidth / photo.naturalHeight || aspect;
            texture(gl, 0, photo);
            texture(gl, 1, map);
            gl.uniform1i(loc.photo, 0);
            gl.uniform1i(loc.depth, 1);
            ready = true;
            resize();
            kick();
            // Show the canvas only after its first frame has been drawn.
            requestAnimationFrame(() => requestAnimationFrame(() => { if (!disposed) setLive(true); }));
        }).catch(() => {});

        return () => {
            disposed = true;
            if (raf) cancelAnimationFrame(raf);
            io.disconnect();
            document.removeEventListener('visibilitychange', onVisibility);
            canvas.removeEventListener('webglcontextlost', onLost);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        };
    }, [src, depth, strength, focus]);

    return (
        <div ref={wrapRef} className="cine-photo overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} fetchPriority={priority ? 'high' : undefined} className="absolute inset-0 h-full w-full object-cover" />
            {depth && (
                <canvas
                    ref={canvasRef}
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full transition-opacity duration-1000"
                    style={{ opacity: live ? 1 : 0 }}
                />
            )}
        </div>
    );
}

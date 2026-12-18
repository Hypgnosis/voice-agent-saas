'use client';
import { useEffect, useSyncExternalStore } from 'react';

// One shared scroll/resize listener for every scroll-driven section.
const subscribers = new Set();
let ticking = false;
function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
        ticking = false;
        subscribers.forEach((fn) => fn());
    });
}
function subscribeScroll(fn) {
    if (subscribers.size === 0) {
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
    }
    subscribers.add(fn);
    return () => {
        subscribers.delete(fn);
        if (subscribers.size === 0) {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        }
    };
}

const clamp = (v) => Math.max(0, Math.min(1, v));

// Writes the section's progress to `--p` (0..1) on every frame it changes and
// hands it to `onProgress`. mode 'pin': progress through a tall section whose
// child is sticky. mode 'pass': progress while the element crosses the screen.
export function useScrollProgress(ref, { mode = 'pin', onProgress, fixed = null } = {}) {
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        let lastP = -1;
        const measure = () => {
            const r = el.getBoundingClientRect();
            const vh = window.innerHeight;
            let p;
            if (fixed !== null) p = fixed;
            else if (mode === 'pin') p = clamp(-r.top / Math.max(1, r.height - vh));
            else p = clamp((vh - r.top) / (vh + r.height));
            if (Math.abs(p - lastP) < 0.0005) return;
            lastP = p;
            el.style.setProperty('--p', p.toFixed(4));
            onProgress?.(p);
        };
        measure();
        return subscribeScroll(measure);
    }, [ref, mode, onProgress, fixed]);
}

const mediaSubscribers = new Map();
function subscribeMedia(query) {
    if (!mediaSubscribers.has(query)) {
        mediaSubscribers.set(query, (cb) => {
            const m = window.matchMedia(query);
            m.addEventListener('change', cb);
            return () => m.removeEventListener('change', cb);
        });
    }
    return mediaSubscribers.get(query);
}
export function useMedia(query, serverValue = false) {
    return useSyncExternalStore(subscribeMedia(query), () => window.matchMedia(query).matches, () => serverValue);
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');

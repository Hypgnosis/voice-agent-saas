'use client';
// ═══════════════════════════════════════════════════════════════════════════
// SITE MOTION — small scroll devices for generated sites (scroll-craft style)
// ═══════════════════════════════════════════════════════════════════════════
// Reveal: content eases in when it enters the viewport ("in").
// Kinetic: a headline assembles word by word ("kinetic").
// CountUp: a number lands instead of just appearing ("count").
// All of them render their final state for reduced motion and for crawlers,
// and observe the viewport only once (no scroll-handler work).
// ═══════════════════════════════════════════════════════════════════════════

import { useEffect, useRef, useState } from 'react';

// Viewport state for a block: 'idle' (server render, no JS, reduced motion,
// or already on screen when the page loaded: shown as-is), 'hidden' (below
// the fold, waiting to be scrolled to) and 'shown' (just scrolled into view).
// State only changes inside the observer callback, so content is never left
// hidden and nothing re-renders in a loop.
function useInView(ref, { margin = '0px 0px -12% 0px' } = {}) {
    const [state, setState] = useState('idle');
    useEffect(() => {
        const el = ref.current;
        if (!el || !('IntersectionObserver' in window)) return undefined;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
        let first = true;
        const io = new IntersectionObserver(([entry]) => {
            if (first) {
                first = false;
                if (entry.isIntersecting) { io.disconnect(); return; } // on screen from the start
                setState('hidden');
                return;
            }
            if (entry.isIntersecting) {
                setState('shown');
                io.disconnect();
            }
        }, { rootMargin: margin });
        io.observe(el);
        return () => io.disconnect();
    }, [ref, margin]);
    return state;
}

export function Reveal({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) {
    const ref = useRef(null);
    const seen = useInView(ref) !== 'hidden';
    return (
        <Tag
            ref={ref}
            className={className}
            style={{
                ...style,
                opacity: seen ? 1 : 0,
                transform: seen ? 'none' : 'translate3d(0, 28px, 0)',
                transition: `opacity 700ms cubic-bezier(.16,1,.3,1) ${delay}ms, transform 900ms cubic-bezier(.16,1,.3,1) ${delay}ms`,
            }}
            {...rest}
        >
            {children}
        </Tag>
    );
}

export function Kinetic({ as: Tag = 'h2', text, className = '', style }) {
    const ref = useRef(null);
    const seen = useInView(ref) !== 'hidden';
    const words = String(text || '').split(/\s+/).filter(Boolean);
    return (
        <Tag ref={ref} className={className} style={style} aria-label={text}>
            {words.map((w, i) => (
                <span key={i} aria-hidden="true" className="inline-block overflow-hidden align-bottom pb-[0.08em]">
                    <span
                        className="inline-block"
                        style={{
                            transform: seen ? 'none' : 'translate3d(0, 105%, 0)',
                            transition: `transform 900ms cubic-bezier(.16,1,.3,1) ${i * 70}ms`,
                        }}
                    >
                        {w}
                    </span>
                    {i < words.length - 1 ? ' ' : ''}
                </span>
            ))}
        </Tag>
    );
}

// Animates the first number inside `text` (e.g. "Over 600 practices") when it
// scrolls into view. Server render and reduced motion show the real number.
export function CountUp({ text, className = '', style, as: Tag = 'span' }) {
    const ref = useRef(null);
    const state = useInView(ref);
    const match = /(\d[\d,.]*)/.exec(String(text || ''));
    const target = match ? Number(match[1].replace(/,/g, '')) : null;
    const [shown, setShown] = useState(null);
    useEffect(() => {
        if (state !== 'shown' || target === null || !Number.isFinite(target)) return undefined;
        let raf = 0;
        const start = performance.now();
        const tick = (now) => {
            const k = Math.min(1, (now - start) / 1400);
            setShown(Math.round(target * (1 - (1 - k) ** 3)));
            if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [state, target]);
    if (!match || target === null || !Number.isFinite(target)) return <Tag className={className} style={style}>{text}</Tag>;
    const value = state === 'hidden' ? 0 : state === 'shown' && shown !== null ? shown : target;
    const formatted = match[1].includes(',') ? value.toLocaleString('en-US') : String(value);
    return (
        <Tag ref={ref} className={className} style={style} aria-label={text}>
            <span aria-hidden="true">{text.slice(0, match.index)}{formatted}{text.slice(match.index + match[1].length)}</span>
        </Tag>
    );
}

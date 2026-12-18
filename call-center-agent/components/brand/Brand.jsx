// The crown mark (the real logo, cropped) and the wordmark.
// The logo sits on near-black, so it is blended with `screen`: the black
// drops out on any dark ground and only the chrome and the orb remain.

/* eslint-disable @next/next/no-img-element */

export function CrownMark({ size = 28, className = '' }) {
    return (
        <img
            src={size > 64 ? '/brand/crown.webp' : '/brand/crown-sm.webp'}
            alt=""
            width={Math.round(size * 1.366)}
            height={size}
            className={`crown-img select-none ${className}`}
            style={{ width: Math.round(size * 1.366), height: size }}
            draggable={false}
        />
    );
}

export function Wordmark({ size = 28, sub, className = '' }) {
    return (
        <span className={`inline-flex items-center gap-2.5 ${className}`}>
            <CrownMark size={size} />
            <span className="leading-none">
                <span className="block text-[15px] font-semibold tracking-[-0.01em] text-ink">Sovereign Agent</span>
                {sub && <span className="mt-1 block text-[11px] text-ink-mute">{sub}</span>}
            </span>
        </span>
    );
}

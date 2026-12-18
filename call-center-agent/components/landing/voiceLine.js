// Geometry for the silver voice line and the crown it folds into.
// Both are N points in a 1000 x 600 box, so the close can interpolate one
// into the other point by point. The orb sits at ORB (centre of the crown).

export const N = 220;
export const BOX = { w: 1000, h: 600 };
export const ORB = { x: 500, y: 330, r: 92 };

// A speech-like waveform: bursts under an envelope, quiet at both ends.
export function wavePoints(phase = 0, amp = 1, n = N) {
    const pts = new Array(n);
    for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const env = Math.pow(Math.sin(Math.PI * t), 1.4);
        const burst = 0.5 + 0.5 * Math.abs(Math.sin(t * 7.3 + 0.9 + phase * 0.35) * Math.sin(t * 2.2 + 0.4));
        const y = ORB.y - amp * 150 * env * burst * Math.sin(t * Math.PI * 2 * 9 + phase);
        pts[i] = [t * BOX.w, y];
    }
    return pts;
}

function arc(cx, cy, r, from, to, steps) {
    const out = [];
    for (let i = 1; i <= steps; i++) {
        const a = ((from + (to - from) * (i / steps)) * Math.PI) / 180;
        out.push([cx + r * Math.cos(a), cy - r * Math.sin(a)]);
    }
    return out;
}

// One continuous stroke tracing the crown: left base, left spike, the left
// waveform, over the orb to the top spike, the right waveform, the right
// spike, the right base, then the arched band back to the left.
// The waveform inside the crown: smooth loops, tallest in the middle.
function crownWave(x0, x1, steps = 56) {
    const out = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const amp = 118 * Math.pow(Math.sin(Math.PI * t), 0.7);
        out.push([x0 + (x1 - x0) * t, ORB.y - amp * Math.sin(Math.PI * 2 * 2.5 * t)]);
    }
    return out;
}

function crownKeyPoints() {
    const left = [[175, 520], [78, 150], [168, 298], ...crownWave(168, 388)];
    const ringR = ORB.r + 20;
    const up = arc(ORB.x, ORB.y, ringR, 180, 118, 8);
    const spike = [[474, 196], [486, 140], [462, 112], [500, 52], [538, 112], [514, 140], [526, 196]];
    const down = arc(ORB.x, ORB.y, ringR, 62, 0, 8);
    const right = [
        ...crownWave(612, 832), // 2.5 loops, so this is the mirror image of the left side
        [832, 298], [922, 150], [825, 520],
    ];
    const band = [];
    for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        // quadratic arch from the right base back to the left base
        const x = (1 - t) * (1 - t) * 825 + 2 * (1 - t) * t * 500 + t * t * 175;
        const y = (1 - t) * (1 - t) * 520 + 2 * (1 - t) * t * 452 + t * t * 520;
        band.push([x, y]);
    }
    return [...left, ...up, ...spike, ...down, ...right, ...band];
}

function resample(points, n) {
    const seg = [];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
        const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
        seg.push(d);
        total += d;
    }
    const out = [points[0]];
    let idx = 0;
    let acc = 0;
    for (let k = 1; k < n - 1; k++) {
        const target = (total * k) / (n - 1);
        while (idx < seg.length - 1 && acc + seg[idx] < target) acc += seg[idx++];
        const t = seg[idx] ? (target - acc) / seg[idx] : 0;
        const a = points[idx];
        const b = points[idx + 1];
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    out.push(points[points.length - 1]);
    return out;
}

export const CROWN = resample(crownKeyPoints(), N);

export function toPath(pts) {
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) d += `L${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
    return d;
}

// Interpolates wave -> crown. Points further along the line start later, so
// the line visibly folds from left to right instead of collapsing at once.
export function morphPath(wave, p) {
    const out = new Array(N);
    for (let i = 0; i < N; i++) {
        const delay = (i / N) * 0.35;
        const local = Math.max(0, Math.min(1, (p - delay) / 0.65));
        const e = local < 0.5 ? 4 * local * local * local : 1 - Math.pow(-2 * local + 2, 3) / 2;
        out[i] = [wave[i][0] + (CROWN[i][0] - wave[i][0]) * e, wave[i][1] + (CROWN[i][1] - wave[i][1]) * e];
    }
    return toPath(out);
}

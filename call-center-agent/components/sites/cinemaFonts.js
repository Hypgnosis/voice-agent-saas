// Display typefaces for the Cinematic template. One is chosen per site
// (site.typeface); body text stays in the app's sans. Not preloaded, so a
// page only downloads the face it actually uses.
import { Archivo, Bodoni_Moda, Fraunces, Italiana } from 'next/font/google';

const luxe = Bodoni_Moda({ subsets: ['latin'], style: ['normal', 'italic'], display: 'swap', preload: false, variable: '--cine-luxe' });
const editorial = Italiana({ subsets: ['latin'], weight: '400', display: 'swap', preload: false, variable: '--cine-editorial' });
const bold = Archivo({ subsets: ['latin'], axes: ['wdth'], display: 'swap', preload: false, variable: '--cine-bold' });
const soft = Fraunces({ subsets: ['latin'], style: ['normal', 'italic'], display: 'swap', preload: false, variable: '--cine-soft' });

// How each face is set: the giant word, headings, and the small caps labels.
export const CINEMA_TYPE = {
    luxe: { font: luxe, family: 'var(--cine-luxe)', scale: 1, big: { fontWeight: 500, letterSpacing: '0.01em', textTransform: 'uppercase' }, heading: { fontWeight: 400, letterSpacing: '-0.01em' }, italic: true },
    editorial: { font: editorial, family: 'var(--cine-editorial)', scale: 0.98, big: { fontWeight: 400, letterSpacing: '0.06em', textTransform: 'uppercase' }, heading: { fontWeight: 400, letterSpacing: '0.01em' }, italic: false },
    bold: { font: bold, family: 'var(--cine-bold)', scale: 0.74, big: { fontWeight: 800, fontStretch: '125%', letterSpacing: '-0.03em', textTransform: 'uppercase' }, heading: { fontWeight: 700, fontStretch: '112%', letterSpacing: '-0.025em' }, italic: false },
    soft: { font: soft, family: 'var(--cine-soft)', scale: 1, big: { fontWeight: 600, letterSpacing: '-0.03em' }, heading: { fontWeight: 500, letterSpacing: '-0.02em' }, italic: true },
};

export const ALL_CINEMA_FONT_VARS = Object.values(CINEMA_TYPE).map((t) => t.font.variable).join(' ');

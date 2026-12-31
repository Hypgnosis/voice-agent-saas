// Stand-in for next/font/google in a static export: each face becomes a
// class that sets its CSS variable (defined in the exported stylesheet),
// and the font files come from Google Fonts.
const face = (family) => (opts = {}) => {
    const cls = `nf${String(opts.variable || '--font').replace(/[^a-zA-Z0-9-]/g, '')}`;
    return { variable: cls, className: cls, style: { fontFamily: family } };
};
export const Fraunces = face('Fraunces');
export const Bodoni_Moda = face('Bodoni Moda');
export const Italiana = face('Italiana');
export const Archivo = face('Archivo');

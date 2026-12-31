// ═══════════════════════════════════════════════════════════════════════════
// STATIC EXPORT — a Cinematic talking website as plain files
// ═══════════════════════════════════════════════════════════════════════════
// For businesses that host their own site (for example by dragging a folder
// onto Netlify): every page in every language is rendered to finished HTML,
// the interactive parts are one small script that wakes the page up, and the
// photos are copied in. The voice assistant still lives in this app and is
// framed from it (--agent). Contact forms post to Netlify Forms.
//
//   one time:  npm install --prefix tools/static-export
//   then:      node tools/static-export/export.mjs <businessId> <outDir> --domain https://example.com
//              [--agent https://sovereign-agent.netlify.app] [--keep <file or folder>]... [--head <file.html>]
//
// --keep copies files from the old site as they are (robots.txt, llms.txt,
// images other sites link to). --head adds an HTML snippet (structured data)
// to the home pages. The output folder is only ever emptied if a previous
// export made it.
// ═══════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..', '..');
const MARKER = '.static-export';

// ── arguments ────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const opt = (name, fallback = '') => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const many = (name) => argv.flatMap((a, i) => (a === `--${name}` ? [argv[i + 1]] : []));
const positional = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const [bid, outArg] = positional;
const domain = opt('domain').replace(/\/+$/, '');
const agentOrigin = opt('agent', 'https://sovereign-agent.netlify.app').replace(/\/+$/, '');
if (!/^[A-Za-z0-9_-]{1,128}$/.test(bid || '') || !outArg || !/^https:\/\//.test(domain)) {
    console.error('Usage: node tools/static-export/export.mjs <businessId> <outDir> --domain https://example.com [--agent URL] [--keep path]... [--head file]');
    process.exit(1);
}
const OUT = resolve(outArg);

// ── the site, from Firestore ─────────────────────────────────────────────
process.loadEnvFile(join(APP, '.env.local'));
const { createJiti } = await import(pathToFileURL(join(APP, 'node_modules/jiti/lib/jiti.mjs')).href);
const jiti = createJiti(pathToFileURL(join(APP, 'package.json')).href, { alias: { '@': APP }, interopDefault: true });
const { adminDb } = await jiti.import('@/lib/firebase/admin');
const { readAsset } = await jiti.import('@/lib/sites/assets');
const { newSite } = await jiti.import('@/lib/sites/store');
const { localizeSite, siteLangs, siteLogo, resolveImage } = await jiti.import('@/lib/sites/pages');

const bizSnap = await adminDb.collection('businesses').doc(bid).get();
const siteSnap = await adminDb.collection('sites').doc(bid).get();
if (!bizSnap.exists || !siteSnap.exists) throw new Error(`No business or site ${bid}`);
const business = { id: bid, ...bizSnap.data() };
const site = { ...newSite(business), ...siteSnap.data() };
if (site.template !== 'cinema') throw new Error('Only Cinematic sites can be exported for now.');
const langs = siteLangs(site);
const primary = langs[0];

// ── output folder (only ever emptied if a previous export made it) ──────
if (existsSync(OUT) && readdirSync(OUT).length) {
    if (!existsSync(join(OUT, MARKER))) throw new Error(`${OUT} is not empty and wasn't made by this tool; choose another folder.`);
    rmSync(OUT, { recursive: true, force: true });
}
mkdirSync(join(OUT, 'assets'), { recursive: true });
writeFileSync(join(OUT, MARKER), `Static export of ${business.name} (${bid}), ${new Date().toISOString()}\n`);

// ── script bundles ───────────────────────────────────────────────────────
const fontShim = {
    name: 'next-font-shim',
    setup(b) { b.onResolve({ filter: /^next\/font\/google$/ }, () => ({ path: join(HERE, 'font-shim.js') })); },
};
const common = {
    bundle: true,
    jsx: 'automatic',
    loader: { '.js': 'jsx' },
    tsconfig: join(APP, 'tsconfig.json'),
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [fontShim],
    logLevel: 'error',
};
const tmp = join(HERE, '.build');
mkdirSync(tmp, { recursive: true });
await build({ ...common, entryPoints: [join(HERE, 'ssr.jsx')], platform: 'node', format: 'cjs', outfile: join(tmp, 'ssr.cjs') });
const client = await build({ ...common, entryPoints: [join(HERE, 'client.jsx')], platform: 'browser', format: 'iife', target: 'es2020', minify: true, write: false, outfile: 'site.js' });
const hash = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 10);
const js = client.outputFiles[0].contents;
const jsName = `site-${hash(js)}.js`;
writeFileSync(join(OUT, 'assets', jsName), js);
const require = createRequire(join(APP, 'package.json'));
delete require.cache[join(tmp, 'ssr.cjs')];
const { render } = createRequire(import.meta.url)(join(tmp, 'ssr.cjs'));

// ── stylesheet ───────────────────────────────────────────────────────────
const postcss = require('postcss');
const tailwind = require('@tailwindcss/postcss');
const cssIn = join(HERE, 'site.css');
const css = (await postcss([tailwind({ base: APP, optimize: { minify: true } })]).process(readFileSync(cssIn, 'utf8'), { from: cssIn })).css;
const cssName = `site-${hash(css)}.css`;
writeFileSync(join(OUT, 'assets', cssName), css);

const FONTS = {
    soft: 'family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..700',
    luxe: 'family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..900;1,6..96,400..900',
    editorial: 'family=Italiana',
    bold: 'family=Archivo:wdth,wght@62..125,100..900',
};
const fontsHref = `https://fonts.googleapis.com/css2?family=Geist:wght@300..700&${FONTS[site.typeface] || FONTS.luxe}&display=swap`;

// ── pages ────────────────────────────────────────────────────────────────
const pathFor = (lang, page = '') => {
    const alt = lang !== primary ? `/${lang}` : '';
    if (!page) return alt ? `${alt}/` : '/';
    return `${alt}/${page}`;
};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const links = { base: '', primary, langPrefix: true, embedOrigin: agentOrigin, forms: 'netlify' };
const headExtra = opt('head') ? readFileSync(opt('head'), 'utf8') : '';
const logo = siteLogo(site);
const OG_LOCALE = { es: 'es_MX', en: 'en_US' };

// Old single-page links (#/servicios) land on the new pages.
const hashRoutes = `<script>(function(h){if(h.indexOf('#/')!==0)return;var s=h.slice(2).split(/[/?#]/)[0].toLowerCase();var ok=${JSON.stringify(Object.fromEntries(site.pages.map((p) => [p.slug, `/${p.slug}`])))};if(s==='inicio'||s==='')location.replace('/');else if(ok[s])location.replace(ok[s]);})(location.hash);</script>`;

// What the browser needs: this page's blocks, the other pages' names only,
// and nothing private (no preview key, prompts or usage).
function slim(localized, page) {
    const { template, palette, typeface, lang, langs: ls, primary_lang, content, images, depth_maps } = localized;
    return {
        template, palette, typeface, lang, langs: ls, primary_lang, content, images, depth_maps, logo: localized.logo,
        pages: localized.pages.map((p) => (p.slug === page ? p : { ...p, blocks: [] })),
    };
}

const assetRe = new RegExp(`/api/sites/assets/${bid}/([0-9a-f-]{36}\\.(?:jpg|webp))`, 'g');
const assets = new Set();
const sitemap = [];
let count = 0;

for (const lang of langs) {
    const localized = localizeSite(site, lang);
    const c = localized.content;
    const brand = c.brand_name || business.name;
    for (const page of ['', ...localized.pages.map((p) => p.slug)]) {
        const pg = page ? localized.pages.find((p) => p.slug === page) : null;
        const props = { site: slim(localized, page), slug: business.slug, whatsapp: business.whatsapp_display_number || '', links, page };
        const body = render(props);
        const data = JSON.stringify(props).replace(/</g, '\\u003c');
        for (const m of data.matchAll(assetRe)) assets.add(m[1]);

        const title = pg ? `${pg.title} | ${brand}` : [brand, c.hero_headline].filter(Boolean).join(' | ');
        const description = (pg ? pg.intro || c.hero_lede : c.hero_lede || c.tagline) || '';
        const url = `${domain}${pathFor(lang, page)}`;
        const ogImage = resolveImage(localized, pg?.image || 'cine1');
        const alternates = langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${domain}${pathFor(l, page)}">`).join('')
            + `<link rel="alternate" hreflang="x-default" href="${domain}${pathFor(primary, page)}">`;
        const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#0a0908">
<link rel="canonical" href="${url}">
${langs.length > 1 ? alternates : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(brand)}">
<meta property="og:locale" content="${OG_LOCALE[lang] || lang}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
${ogImage ? `<meta property="og:image" content="${domain}${ogImage}"><meta name="twitter:card" content="summary_large_image">` : ''}
${logo ? `<link rel="icon" href="${logo}"><link rel="apple-touch-icon" href="${logo}">` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fontsHref}">
<link rel="stylesheet" href="/assets/${cssName}">
${hashRoutes}
${!page && headExtra ? headExtra : ''}
</head>
<body>
<div id="site">${body}</div>
<script id="site-data" type="application/json">${data}</script>
<script src="/assets/${jsName}" defer></script>
</body>
</html>
`;
        const dir = join(OUT, ...pathFor(lang, page).split('/').filter(Boolean));
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'index.html'), html);
        if (!page && lang === primary) writeFileSync(join(OUT, '404.html'), html.replace('index, follow', 'noindex'));
        sitemap.push({ lang, page });
        count++;
    }
}

// ── photos ───────────────────────────────────────────────────────────────
const assetDir = join(OUT, 'api', 'sites', 'assets', bid);
mkdirSync(assetDir, { recursive: true });
for (const file of assets) {
    const asset = await readAsset(adminDb, bid, file.split('.')[0]);
    if (asset) writeFileSync(join(assetDir, file), asset.buffer);
    else console.warn('missing photo', file);
}

// ── files kept from the old site ─────────────────────────────────────────
for (const keep of many('keep')) {
    const target = join(OUT, basename(keep));
    cpSync(keep, target, { recursive: statSync(keep).isDirectory() });
}

// ── hosting files ────────────────────────────────────────────────────────
const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.map(({ lang, page }) => `  <url>
    <loc>${domain}${pathFor(lang, page)}</loc>
    <lastmod>${today}</lastmod>
${langs.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${domain}${pathFor(l, page)}"/>`).join('\n')}
  </url>`).join('\n')}
</urlset>
`);
// The page may use the microphone only inside the voice assistant's frame.
writeFileSync(join(OUT, '_headers'), `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), geolocation=(), microphone=(self "${agentOrigin}")

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/api/sites/assets/*
  Cache-Control: public, max-age=31536000, immutable

/sitemap.xml
  Content-Type: application/xml; charset=utf-8
  Cache-Control: public, max-age=3600
`);
writeFileSync(join(OUT, '_redirects'), `/inicio  /  301\n/home  /  301\n`);
if (!existsSync(join(OUT, 'robots.txt'))) writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${domain}/sitemap.xml\n`);

rmSync(tmp, { recursive: true, force: true });
console.log(`Exported ${count} pages (${langs.join(', ')}), ${assets.size} photos -> ${OUT}`);
process.exit(0);

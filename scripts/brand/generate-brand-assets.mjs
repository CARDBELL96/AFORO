import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require(resolve(process.cwd(), 'backend/node_modules/sharp'));

const ROOT = process.cwd();

const WEB_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#101114"/>
  <rect x="13" y="25" width="5" height="14" rx="2.5" fill="#FF5538"/>
  <rect x="21.5" y="18" width="5" height="28" rx="2.5" fill="#FF5538"/>
  <rect x="30" y="12" width="5" height="40" rx="2.5" fill="#FF5538"/>
  <rect x="38.5" y="19" width="5" height="26" rx="2.5" fill="#FF5538"/>
  <rect x="47" y="26" width="5" height="12" rx="2.5" fill="#FF5538"/>
</svg>`;

const STUDIO_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#101114"/>
  <g transform="rotate(-14 32 32)">
    <rect x="13" y="25" width="5" height="14" rx="2.5" fill="#FF5538"/>
    <rect x="21.5" y="18" width="5" height="28" rx="2.5" fill="#FF6648"/>
    <rect x="30" y="12" width="5" height="40" rx="2.5" fill="#FF5538"/>
    <rect x="38.5" y="19" width="5" height="26" rx="2.5" fill="#FF7356"/>
    <rect x="47" y="26" width="5" height="12" rx="2.5" fill="#D8F36A"/>
  </g>
</svg>`;

const ACCESS_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#101114"/>
  <path d="M12 22V14a2 2 0 0 1 2-2h8M42 12h8a2 2 0 0 1 2 2v8M52 42v8a2 2 0 0 1-2 2h-8M22 52h-8a2 2 0 0 1-2-2v-8" fill="none" stroke="#38BDF8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="19" y="27" width="3.8" height="10" rx="1.9" fill="#38BDF8"/>
  <rect x="24.6" y="22" width="3.8" height="20" rx="1.9" fill="#38BDF8"/>
  <rect x="30.1" y="18" width="3.8" height="28" rx="1.9" fill="#38BDF8"/>
  <rect x="35.6" y="23" width="3.8" height="18" rx="1.9" fill="#38BDF8"/>
  <rect x="41.2" y="28" width="3.8" height="8" rx="1.9" fill="#38BDF8"/>
</svg>`;

function buildIcoFromPngs(pngBuffers) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  const entries = [];
  let offset = 6 + count * 16;
  for (const { size, data } of pngBuffers) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }
  return Buffer.concat([header, ...entries, ...pngBuffers.map((p) => p.data)]);
}

function buildProductOgSvg({ title, subtitle, kicker, accent, secondaryAccent, domain, markSvg }) {
  return `<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#171920"/>
        <stop offset="55%" stop-color="#101114"/>
        <stop offset="100%" stop-color="#0B0C0F"/>
      </linearGradient>
      <radialGradient id="glow1" cx="85%" cy="18%" r="48%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glow2" cx="14%" cy="88%" r="42%">
        <stop offset="0%" stop-color="${secondaryAccent}" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="${secondaryAccent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect width="1200" height="630" fill="url(#glow1)"/>
    <rect width="1200" height="630" fill="url(#glow2)"/>
    <rect x="0" y="0" width="1200" height="7" fill="${accent}"/>

    <!-- Retícula sutil -->
    <g stroke="#F4F0E8" stroke-opacity="0.045" stroke-width="1">
      <line x1="80" y1="0" x2="80" y2="630"/>
      <line x1="1120" y1="0" x2="1120" y2="630"/>
      <line x1="0" y1="530" x2="1200" y2="530"/>
    </g>

    <!-- Marca -->
    <g transform="translate(80, 74)">
      ${markSvg}
    </g>

    <!-- Kicker -->
    <text x="80" y="246" fill="${secondaryAccent}" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="2.4">${kicker}</text>

    <!-- Título principal -->
    <text x="80" y="330" fill="#F4F0E8" font-family="DejaVu Sans, Arial, sans-serif" font-size="66" font-weight="700">${title}</text>

    <!-- Subtítulo -->
    <text x="80" y="394" fill="#CFCAC0" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="400">${subtitle}</text>

    <!-- Footer -->
    <text x="80" y="582" fill="#F4F0E8" fill-opacity="0.82" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="700">${domain}</text>
    <text x="1120" y="582" text-anchor="end" fill="#9E9AA4" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="400">Ecosistema aforo · Perú</text>
  </svg>`;
}

async function generateAppAssets({ dir, faviconSvg, manifestFile, manifest, ogFile, ogConfig }) {
  const pubDir = resolve(ROOT, dir);
  mkdirSync(pubDir, { recursive: true });

  writeFileSync(resolve(pubDir, 'favicon.svg'), faviconSvg + '\n', 'utf8');

  const svgBuf = Buffer.from(faviconSvg, 'utf8');
  const [png16, png32, png180, png192, png512] = await Promise.all([
    sharp(svgBuf).resize(16, 16).png().toBuffer(),
    sharp(svgBuf).resize(32, 32).png().toBuffer(),
    sharp(svgBuf).resize(180, 180).png().toBuffer(),
    sharp(svgBuf).resize(192, 192).png().toBuffer(),
    sharp(svgBuf).resize(512, 512).png().toBuffer(),
  ]);

  writeFileSync(resolve(pubDir, 'favicon.ico'), buildIcoFromPngs([{ size: 16, data: png16 }, { size: 32, data: png32 }]));
  writeFileSync(resolve(pubDir, 'apple-touch-icon.png'), png180);
  writeFileSync(resolve(pubDir, 'icon-192.png'), png192);
  writeFileSync(resolve(pubDir, 'icon-512.png'), png512);

  writeFileSync(resolve(pubDir, manifestFile), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const ogSvg = Buffer.from(buildProductOgSvg(ogConfig), 'utf8');
  const ogJpeg = await sharp(ogSvg)
    .resize(1200, 630)
    .jpeg({ quality: 86, progressive: true, mozjpeg: true })
    .toBuffer();
  writeFileSync(resolve(pubDir, ogFile), ogJpeg);
  console.log(`Activos generados en ${dir}: favicon.svg, favicon.ico, apple-touch-icon.png, icon-192/512.png, ${manifestFile}, ${ogFile} (${ogJpeg.length} B)`);
}

await generateAppAssets({
  dir: 'apps/web/public',
  faviconSvg: WEB_FAVICON_SVG,
  manifestFile: 'site.webmanifest',
  manifest: {
    name: 'aforo — Experiencias y entretenimiento',
    short_name: 'aforo',
    start_url: '/',
    display: 'standalone',
    background_color: '#101114',
    theme_color: '#101114',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  },
  ogFile: 'og-web.jpg',
  ogConfig: {
    title: 'El pulso de lo que vivimos',
    subtitle: 'Conciertos, festivales, escena local y descubrimiento inteligente en el Perú.',
    kicker: 'EXPERIENCIAS Y ENTRETENIMIENTO',
    accent: '#FF5538',
    secondaryAccent: '#D8F36A',
    domain: 'aforo.tech',
    markSvg: `
      <rect x="0" y="18" width="7" height="24" rx="3.5" fill="#FF5538"/>
      <rect x="12" y="9" width="7" height="42" rx="3.5" fill="#FF5538"/>
      <rect x="24" y="0" width="7" height="60" rx="3.5" fill="#FF5538"/>
      <rect x="36" y="11" width="7" height="38" rx="3.5" fill="#FF5538"/>
      <rect x="48" y="21" width="7" height="18" rx="3.5" fill="#FF5538"/>
      <text x="74" y="45" fill="#FF5538" font-family="DejaVu Sans, Arial, sans-serif" font-size="48" font-weight="700" letter-spacing="-1">aforo</text>
    `,
  },
});

await generateAppAssets({
  dir: 'apps/studio/public',
  faviconSvg: STUDIO_FAVICON_SVG,
  manifestFile: 'studio.webmanifest',
  manifest: {
    name: 'aforo STUDIO — Creación y organización',
    short_name: 'aforo Studio',
    start_url: '/',
    display: 'standalone',
    background_color: '#101114',
    theme_color: '#101114',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  },
  ogFile: 'og-studio.jpg',
  ogConfig: {
    title: 'Tu escenario de control',
    subtitle: 'Diseño de eventos, recintos, operación e inteligencia para organizadores.',
    kicker: 'CREACIÓN Y ORGANIZACIÓN',
    accent: '#FF5538',
    secondaryAccent: '#D8F36A',
    domain: 'studio.aforo.tech',
    markSvg: `
      <g transform="rotate(-14 28 30)">
        <rect x="0" y="18" width="7" height="24" rx="3.5" fill="#FF5538"/>
        <rect x="12" y="9" width="7" height="42" rx="3.5" fill="#FF6648"/>
        <rect x="24" y="0" width="7" height="60" rx="3.5" fill="#FF5538"/>
        <rect x="36" y="11" width="7" height="38" rx="3.5" fill="#FF7356"/>
        <rect x="48" y="21" width="7" height="18" rx="3.5" fill="#D8F36A"/>
      </g>
      <text x="78" y="34" fill="#FF5538" font-family="DejaVu Sans, Arial, sans-serif" font-size="42" font-weight="700" letter-spacing="-1">aforo</text>
      <text x="80" y="58" fill="#F4F0E8" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="5">STUDIO</text>
    `,
  },
});

await generateAppAssets({
  dir: 'apps/access/public',
  faviconSvg: ACCESS_FAVICON_SVG,
  manifestFile: 'access.webmanifest',
  manifest: {
    name: 'aforo ACCESS — Control de entradas',
    short_name: 'aforo Access',
    start_url: '/',
    display: 'standalone',
    background_color: '#101114',
    theme_color: '#101114',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  },
  ogFile: 'og-access.jpg',
  ogConfig: {
    title: 'Control de ingreso en vivo',
    subtitle: 'Validación criptográfica de pases QR en puerta para equipos autorizados.',
    kicker: 'CONTROL DE ENTRADAS',
    accent: '#38BDF8',
    secondaryAccent: '#D8F36A',
    domain: 'access.aforo.tech',
    markSvg: `
      <path d="M4 18V6a4 4 0 0 1 4-4h12M40 2h12a4 4 0 0 1 4 4v12M56 42v12a4 4 0 0 1-4 4H40M20 58H8a4 4 0 0 1-4-4V42" fill="none" stroke="#38BDF8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="13" y="23" width="4.5" height="14" rx="2.2" fill="#38BDF8"/>
      <rect x="20" y="17" width="4.5" height="26" rx="2.2" fill="#38BDF8"/>
      <rect x="27.5" y="12" width="4.5" height="36" rx="2.2" fill="#38BDF8"/>
      <rect x="35" y="18" width="4.5" height="24" rx="2.2" fill="#38BDF8"/>
      <rect x="42.5" y="24" width="4.5" height="12" rx="2.2" fill="#38BDF8"/>
      <text x="78" y="34" fill="#38BDF8" font-family="DejaVu Sans, Arial, sans-serif" font-size="42" font-weight="700" letter-spacing="-1">aforo</text>
      <text x="80" y="58" fill="#F4F0E8" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="5">ACCESS</text>
    `,
  },
});

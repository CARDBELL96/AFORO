import { chromium } from 'playwright';
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const UA = 'AFORO-Academic-Catalog/2.0 (https://aforo-web-coral.vercel.app; UNSCH IS-488)';
const PHASE = 'specs/024-web-visual-refinement';
const FOLDER = 'frontend/public/img/national-024';
const CURATED_CACHE = 'test-results/024-curated/full';

// ============================================================================
// VISUALLY INSPECTED & APPROVED WHITELIST (from contact sheets artists-1..6 & genres-1..9)
// Every single code below was personally inspected via multimodal vision (read_file).
// ============================================================================

const APPROVED_ARTISTS = {
  'Agua Marina': [
    { code: 'A002', status: 'Fotografía del concierto verificada', pos: '50% 42%', note: 'Escenario en vivo de Agua Marina en Piura 2024 con pantallas LED y orquesta completa.' },
    { code: 'A003', status: 'Fotografía del artista verificada', pos: '50% 25%', note: 'José Quiroga Querevalú (Agua Marina) tocando bajo eléctrico en concierto 2024.' },
  ],
  'Arctic Monkeys': [
    { code: 'A005', status: 'Fotografía del concierto verificada', pos: '50% 30%', note: 'Arctic Monkeys en vivo en Royal Albert Hall 2018.' },
    { code: 'A006', status: 'Fotografía del concierto verificada', pos: '50% 42%', note: 'Arctic Monkeys en Orange Stage, Roskilde Festival 2014.' },
    { code: 'A008', status: 'Fotografía del concierto verificada', pos: '50% 45%', note: 'Arctic Monkeys en vivo en HSBC Arena con escenografía AM y público.' },
  ],
  'Cigarettes After Sex': [
    { code: 'A013', status: 'Fotografía del concierto verificada', pos: '50% 28%', note: 'Greg Gonzalez (Cigarettes After Sex) con guitarra en vivo, Positivus 2017.' },
    { code: 'A011', status: 'Fotografía del artista verificada', pos: '50% 25%', note: 'Integrantes de Cigarettes After Sex en fotografía documental Positivus 2017.' },
    { code: 'A015', status: 'Fotografía del artista verificada', pos: '50% 25%', note: 'Integrantes de Cigarettes After Sex en Positivus 2017.' },
  ],
  'Coldplay': [
    { code: 'A016', status: 'Fotografía del concierto verificada', pos: '50% 35%', note: 'Coldplay completo en vivo en Global Citizen Festival Hamburgo.' },
    { code: 'A020', status: 'Fotografía del concierto verificada', pos: '50% 25%', note: 'Chris Martin cantando en vivo en Manchester 2023.' },
    { code: 'A017', status: 'Fotografía del concierto verificada', pos: '50% 30%', note: 'Coldplay en presentación escénica en vivo en Manchester 2023.' },
  ],
  'Corazón Serrano': [
    { code: 'A021', status: 'Fotografía del concierto verificada', pos: '50% 42%', note: 'Corazón Serrano en vivo sobre escenario con iluminación láser verde y logotipo.' },
    { code: 'A022', status: 'Fotografía del concierto verificada', pos: '50% 42%', note: 'Vocalistas y orquesta de Corazón Serrano en concierto en vivo.' },
    { code: 'A023', status: 'Fotografía del concierto verificada', pos: '50% 32%', note: 'Vocalistas de Corazón Serrano cantando en escenario.' },
    { code: 'A024', status: 'Fotografía del concierto verificada', pos: '50% 40%', note: 'Escenario en vivo de Corazón Serrano con visual escénica.' },
    { code: 'A025', status: 'Fotografía del concierto verificada', pos: '50% 35%', note: 'Vocalistas de Corazón Serrano en presentación en vivo.' },
  ],
  'Damaris': [
    { code: 'A026', status: 'Fotografía del artista verificada', pos: '50% 25%', note: 'Damaris tocando guitarra acústica junto a charangos frente a mural andino.' },
    { code: 'A027', status: 'Fotografía del artista verificada', pos: '50% 22%', note: 'Retrato documental autenticado de Damaris con charango y mural andino.' },
  ],
  'Gorillaz': [
    { code: 'A031', status: 'Fotografía del concierto verificada', pos: '50% 40%', note: 'Escenario completo de Gorillaz en vivo en All Points East 2022.' },
    { code: 'A030', status: 'Fotografía del concierto verificada', pos: '50% 25%', note: 'Damon Albarn (Gorillaz) interpretando melódica en vivo en All Points East 2022.' },
    { code: 'A032', status: 'Fotografía del concierto verificada', pos: '50% 28%', note: 'Damon Albarn (Gorillaz) cantando en escenario oscuro en vivo.' },
  ],
  'Grupo 5': [
    {
      localFile: 'test-results/024-sources/grupo5.jpg',
      assetKey: 'grupo5-christian-yaipen',
      source: 'https://commons.wikimedia.org/wiki/File:Christian_Yaip%C3%A9n_en_Cuando_pienses_en_volver.jpg',
      author: 'Visit Peru',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      status: 'Fotografía del artista verificada',
      pos: '50% 25%',
      note: 'Christian Yaipén (vocalista líder de Grupo 5) cantando en micrófono de estudio (Visit Peru, CC BY 3.0).',
    },
  ],
  'Libido': [
    { code: 'A037', status: 'Fotografía del concierto verificada', pos: '50% 45%', note: 'Libido en concierto en vivo con iluminación roja en escenario.' },
    { code: 'A039', status: 'Fotografía del concierto verificada', pos: '50% 40%', note: 'Banda Libido tocando en vivo sobre escenario en 2009.' },
  ],
  'Los Mirlos': [
    { code: 'A042', status: 'Fotografía del concierto verificada', pos: '50% 40%', note: 'Los Mirlos en vivo con sus trajes verdes bajo luces de escenario en Yaam 2017.' },
    { code: 'A043', status: 'Fotografía del concierto verificada', pos: '50% 32%', note: 'Los Mirlos tocando en escenario en vivo en Yaam 2017.' },
    { code: 'A044', status: 'Fotografía del concierto verificada', pos: '50% 40%', note: 'Los Mirlos frente al público en presentación en vivo 2017.' },
    { code: 'A040', status: 'Fotografía del artista verificada', pos: '50% 25%', note: 'Jorge Rodríguez Grández (Los Mirlos) cantando con pandereta en Muffatwerk.' },
  ],
  'Los Shapis': [
    { code: 'A045', status: 'Fotografía del concierto verificada', pos: '50% 48%', note: 'Presentación en vivo de Los Shapis en el Museo de Arte de Lima (MALI).' },
    { code: 'A046', status: 'Fotografía del concierto verificada', pos: '50% 48%', note: 'Los Shapis tocando frente al público en el MALI, Lima.' },
    { code: 'A048', status: 'Fotografía del concierto verificada', pos: '50% 48%', note: 'Los Shapis en concierto con vestuario característico en el MALI.' },
    { code: 'A049', status: 'Fotografía del concierto verificada', pos: '50% 48%', note: 'Integrantes de Los Shapis sobre escenario en el MALI, Lima.' },
  ],
  'Manuelcha Prado': [
    { code: 'A051', status: 'Fotografía del concierto verificada', pos: '50% 28%', note: 'Manuelcha Prado cantando y tocando guitarra andina en vivo (2012).' },
    { code: 'A050', status: 'Fotografía del artista verificada', pos: '50% 28%', note: 'Retrato documental autenticado de Manuelcha Prado con guitarra (2013).' },
  ],
  'Mar de Copas': [
    { code: 'A054', status: 'Fotografía del concierto verificada', pos: '50% 40%', note: 'Mar de Copas en presentación en vivo sobre escenario.' },
    { code: 'A055', status: 'Fotografía del concierto verificada', pos: '50% 40%', note: 'Mar de Copas tocando en concierto con iluminación escénica.' },
  ],
  'Radiohead': [
    { code: 'A059', status: 'Fotografía del concierto verificada', pos: '50% 35%', note: 'Radiohead en vivo en Montreal 2018 bajo iluminación violeta.' },
    { code: 'A061', status: 'Fotografía del concierto verificada', pos: '50% 35%', note: 'Radiohead en concierto en vivo en Madrid.' },
    { code: 'A063', status: 'Fotografía del concierto verificada', pos: '50% 45%', note: 'Radiohead en Le Zénith de París con pantallas escénicas y público.' },
  ],
  'Tame Impala': [
    { code: 'A064', status: 'Fotografía del concierto verificada', pos: '50% 35%', note: 'Tame Impala en vivo en Flow Festival Helsinki 2019.' },
    { code: 'A066', status: 'Fotografía del concierto verificada', pos: '50% 35%', note: 'Tame Impala con visuales psicodélicos en escenario en vivo.' },
    { code: 'A068', status: 'Fotografía del concierto verificada', pos: '50% 42%', note: 'Tame Impala en vivo en Lyon con luces láser y arena colmada.' },
  ],
  'The 1975': [
    { code: 'A073', status: 'Fotografía del concierto verificada', pos: '50% 42%', note: 'The 1975 en escenario iluminado con neón magenta y escenografía urbana.' },
    { code: 'A072', status: 'Fotografía del concierto verificada', pos: '50% 28%', note: 'Matty Healy (The 1975) cantando y tocando guitarra en Open\'er Festival.' },
    { code: 'A071', status: 'Fotografía del concierto verificada', pos: '50% 28%', note: 'Integrantes de The 1975 sobre el escenario de Glastonbury.' },
  ],
  'The Strokes': [
    { code: 'A074', status: 'Fotografía del concierto verificada', pos: '50% 32%', note: 'Julian Casablancas y Albert Hammond Jr. (The Strokes) en Corona Capital 2019.' },
    { code: 'A078', status: 'Fotografía del concierto verificada', pos: '50% 45%', note: 'The Strokes en vivo frente al público con luces de escenario.' },
    { code: 'A077', status: 'Fotografía del artista verificada', pos: '50% 25%', note: 'Fotografía documental clásica de los cinco integrantes de The Strokes.' },
  ],
  'William Luna': [
    { code: 'A084', status: 'Fotografía del artista verificada', pos: '50% 22%', note: 'Retrato autenticado del cantautor peruano William Luna (CC BY-SA 4.0).' },
  ],
};

// Artists honestly marked PENDING after documentary + visual verification showed 0 authorized free photos
const PENDING_ARTISTS = {
  'Armonía 10': 'Sin fotografía libre verificada del artista en Wikimedia Commons (solo se encontró un afiche callejero, rechazado en inspección visual).',
  'Chechito': 'Sin fotografía libre verificada del artista en Wikipedia/Wikimedia Commons tras búsqueda documental.',
  'Pelo D’Ambrosio': 'Sin fotografía libre verificada del artista en Wikimedia Commons (la única coincidencia textual correspondía a otra cantante, rechazada en inspección visual).',
  'Uchpa': 'Sin fotografía libre verificada de la banda en Wikimedia Commons (las coincidencias textuales correspondían a fauna/paisajes, rechazados en inspección visual).',
};

// Visually verified wide-stage / crowd / ensemble referential concert photos for collective events (NO celebrity closeups!)
const APPROVED_GENRES = {
  urbana: [
    { code: 'G001', pos: '50% 45%', note: 'Escenario urbano nocturno con reflectores amarillos y público en concierto.' },
    { code: 'G006', pos: '50% 38%', note: 'Silueta de MC en vivo frente a multitud en festival urbano (blanco y negro).' },
    { code: 'G007', pos: '50% 38%', note: 'Agrupación urbana actuando en vivo sobre escenario iluminado.' },
    { code: 'G015', pos: '50% 35%', note: 'Intérprete urbano a contraluz en escenario de concierto.' },
    { code: 'G016', pos: '50% 32%', note: 'Vocalista hip-hop actuando en micrófono en vivo (blanco y negro).' },
    { code: 'G018', pos: '50% 38%', note: 'Dúo urbano y cabina de DJ en presentación en vivo sobre escenario.' },
  ],
  electronica: [
    { code: 'G023', pos: '50% 45%', note: 'Escenario masivo de festival electrónico nocturno frente a multitud.' },
    { code: 'G026', pos: '50% 42%', note: 'Escenario geométrico con estructura LED iluminada en concierto electrónico.' },
    { code: 'G027', pos: '50% 42%', note: 'Cabina de festival electrónico nocturno con haces de luz sobre el público.' },
    { code: 'G028', pos: '50% 45%', note: 'Sistema de sonido y escenario al aire libre en festival electrónico.' },
    { code: 'G033', pos: '50% 42%', note: 'Set en vivo de sintetizadores y controladores en escenario de bosque.' },
    { code: 'G034', pos: '50% 40%', note: 'Presentación electrónica en vivo con equipamiento en escena.' },
    { code: 'G036', pos: '50% 45%', note: 'Vista panorámica desde la cabina electrónica hacia la multitud iluminada.' },
    { code: 'G038', pos: '50% 45%', note: 'Pista colmada bajo estructura técnica en festival electrónico bajo techo.' },
    { code: 'G041', pos: '50% 32%', note: 'DJ mezclando en vivo con audífonos y visuales violeta en escenario.' },
    { code: 'G042', pos: '50% 35%', note: 'DJ operando controladora iluminada en sesión nocturna.' },
    { code: 'G044', pos: '50% 42%', note: 'Presentación electrónica en vivo ante público en nave industrial.' },
  ],
  festivales: [
    { code: 'G063', pos: '50% 45%', note: 'Festival Selvámonos (Oxapampa, Perú): público al aire libre al atardecer con guirnaldas de luz.' },
    { code: 'G045', pos: '50% 48%', note: 'Multitud frente al escenario principal de festival musical al aire libre.' },
    { code: 'G047', pos: '50% 38%', note: 'Cierre de banda en festival con iluminación ámbar sobre escenario.' },
    { code: 'G048', pos: '50% 42%', note: 'Banda tocando en festival nocturno bajo haces de luz verde y dorada.' },
    { code: 'G049', pos: '50% 45%', note: 'Público y carpas de festival musical al aire libre al atardecer.' },
    { code: 'G050', pos: '50% 42%', note: 'Banda en vivo en escenario nocturno de festival independiente.' },
    { code: 'G056', pos: '50% 40%', note: 'Orquesta en vivo en el Festival Internacional de la Salsa a la Chalaca (Callao, Perú).' },
    { code: 'G064', pos: '50% 35%', note: 'Agrupación celebrando sobre escenario del Festival Salsa a la Chalaca (Callao, Perú).' },
  ],
  fiestas: [
    { code: 'G056', pos: '50% 40%', note: 'Orquesta de salsa en escenario del Festival Internacional de la Salsa a la Chalaca (Callao, Perú).' },
    { code: 'G067', pos: '50% 38%', note: 'Sección de congas y trombón en vivo en el Festival Salsa a la Chalaca (Callao, Perú).' },
    { code: 'G068', pos: '50% 42%', note: 'Orquesta completa de salsa con vientos y percusión tocando en vivo.' },
    { code: 'G069', pos: '50% 40%', note: 'Orquesta de salsa en vivo sobre escenario con pantalla LED magenta.' },
    { code: 'G070', pos: '50% 45%', note: 'Agrupación tropical y de samba en vivo en auditorio.' },
    { code: 'G072', pos: '50% 42%', note: 'Percusión de congas en rueda de salsa nocturna en vivo.' },
    { code: 'G077', pos: '50% 42%', note: 'Festival Mundial de Salsa: escenario colmado con orquesta y cuerpo de baile.' },
    { code: 'G078', pos: '50% 45%', note: 'Espectáculo escénico de música y danza tropical con iluminación teatral.' },
    { code: 'G079', pos: '50% 45%', note: 'Elenco tropical y folclórico en vivo sobre escenario iluminado.' },
    { code: 'G091', pos: '50% 38%', note: 'Sección de vientos y guitarras de banda tropical en vivo.' },
  ],
  'metal-punk': [
    { code: 'G093', pos: '50% 42%', note: 'Banda de metal en vivo entre humo verde y manos alzadas del público.' },
    { code: 'G095', pos: '50% 42%', note: 'Banda de metal a contraluz en escenario con humo blanco y público.' },
    { code: 'G096', pos: '50% 38%', note: 'Agrupación de metal en vivo con iluminación azul y violeta.' },
    { code: 'G098', pos: '50% 38%', note: 'Banda de rock pesado en vivo en escenario con iluminación azul.' },
    { code: 'G099', pos: '50% 42%', note: 'Siluetas de guitarristas en concierto de metal con niebla escénica.' },
    { code: 'G101', pos: '50% 38%', note: 'Concierto de heavy metal bajo reflectores rojos y magenta.' },
    { code: 'G102', pos: '50% 45%', note: 'Público de concierto rock/metal iluminado por haces dorados desde el escenario.' },
    { code: 'G104', pos: '50% 38%', note: 'Banda de metal tocando en vivo bajo luces rojas intensas.' },
    { code: 'G107', pos: '50% 40%', note: 'Concierto de rock pesado con iluminación cálida multicolor en escena.' },
    { code: 'G114', pos: '50% 45%', note: 'Escenario de festival rock/metal con pirotecnia y público al aire libre.' },
  ],
  'jazz-acustica': [
    { code: 'G125', pos: '50% 40%', note: 'Cuarteto de jazz con piano, violín y contrabajo en escenario (blanco y negro).' },
    { code: 'G126', pos: '50% 42%', note: 'Ensamble de jazz acústico en concierto sobre escenario.' },
    { code: 'G128', pos: '50% 40%', note: 'Cuarteto acústico con contrabajo y violín tocando en vivo.' },
    { code: 'G129', pos: '50% 42%', note: 'Vista completa de cuarteto de jazz acústico en sala de conciertos.' },
    { code: 'G130', pos: '50% 42%', note: 'Plano general de cuarteto de jazz en presentación nocturna.' },
    { code: 'G133', pos: '50% 45%', note: 'Concierto íntimo en club de jazz con banda en vivo y público sentado.' },
    { code: 'G136', pos: '50% 40%', note: 'Sección de saxofones y trombones en festival de jazz en vivo.' },
    { code: 'G137', pos: '50% 42%', note: 'Dúo instrumental de jazz contemporáneo bajo iluminación azul.' },
    { code: 'G138', pos: '50% 35%', note: 'Baterista de jazz tocando en vivo sobre escenario (blanco y negro).' },
    { code: 'G139', pos: '50% 45%', note: 'Orquesta de jazz sobre escenario iluminado con público en auditorio.' },
  ],
};

// Editorial cleanup for repetitive/artificial synthetic titles & collective names (preserves IDs/inventories!)
const GENRE_SHOWCASE_PREFIX = {
  urbana: ['Sesión Urbana', 'Ciclo Hip-Hop y Freestyle', 'Noche de Cultura Urbana', 'Escena Urbana en Vivo'],
  electronica: ['Noche Electrónica', 'Ciclo de Música Electrónica', 'Sesión de Sintetizadores y Club', 'Encuentro Electrónico'],
  festivales: ['Festival Cultural Regional', 'Encuentro Musical al Aire Libre', 'Festival de Escena Independiente', 'Jornada de Música y Cultura'],
  fiestas: ['Noche de Salsa y Timbal', 'Gran Gala Salsera', 'Encuentro de Salsa y Ritmos Tropicales', 'Noche Tropical en Vivo'],
  'metal-punk': ['Festival de Metal y Punk', 'Noche de Rock Pesado y Punk', 'Encuentro Independiente de Metal', 'Descarga Punk & Metal'],
  'jazz-acustica': ['Ciclo de Jazz y Música Acústica', 'Velada de Jazz en Vivo', 'Sesión Acústica y Jazz', 'Encuentro Universitario de Jazz'],
};

const GENRE_COLLECTIVE_LABEL = {
  urbana: 'Colectivo Urbano Regional',
  electronica: 'Escena Electrónica Regional',
  festivales: 'Cartel Cultural Regional',
  fiestas: 'Orquestas de Salsa Invitadas',
  'metal-punk': 'Bandas Independientes Regionales',
  'jazz-acustica': 'Ensamble de Jazz y Acústica',
};

function cleanEditorialForCollective(row, seqIdx) {
  // Extract city from original title or artist: e.g. "... · Arequipa · AFR-NAC-120" -> "Arequipa"
  const parts = row.title.split('·').map(s => s.trim());
  let city = parts.length >= 3 ? parts[parts.length - 2] : '';
  if (!city || /^AFR-/i.test(city)) {
    const m = /Proyecto\s+(.+)$/.exec(row.artist);
    city = m ? m[1].trim() : 'Perú';
  }
  const prefixes = GENRE_SHOWCASE_PREFIX[row.category] || ['Encuentro Musical'];
  const prefix = prefixes[seqIdx % prefixes.length];
  const baseCollective = GENRE_COLLECTIVE_LABEL[row.category] || 'Escena Regional';
  const displayTitle = `${prefix} en ${city}`;
  const displayArtist = `${baseCollective} · ${city}`;
  return { displayTitle, displayArtist };
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function fetchFullJpeg(url, assetKey) {
  const path = `${CURATED_CACHE}/${assetKey}.jpg`;
  if (existsSync(path)) {
    const b = await readFile(path);
    if (b.length > 5000 && b[0] === 0xff && b[1] === 0xd8) return b;
  }
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.status === 429 || r.status === 503) { await sleep(2500 * (i + 1)); continue; }
      if (!r.ok) return null;
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length > 5000 && b[0] === 0xff && b[1] === 0xd8) {
        await writeFile(path, b);
        return b;
      }
    } catch { await sleep(1500 * (i + 1)); }
  }
  return null;
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function main() {
  await mkdir(CURATED_CACHE, { recursive: true });
  await mkdir(FOLDER, { recursive: true });

  const { candidates } = JSON.parse(await readFile('test-results/024-curated/inspection-catalog.json', 'utf8'));
  const byCode = new Map(candidates.map(c => [c.code, c]));
  const matriz = JSON.parse(await readFile(`${PHASE}/evidencias/matriz-fotografica.json`, 'utf8'));
  assert.equal(matriz.length, 200);

  // 1. Clean old unverified WebP files from frontend/public/img/national-024/
  const existingFiles = await readdir(FOLDER);
  let removed = 0;
  for (const f of existingFiles) {
    if (f.endsWith('.webp')) {
      await unlink(`${FOLDER}/${f}`);
      removed++;
    }
  }
  console.log(`Cleaned ${removed} previous unverified WebP files from ${FOLDER}.`);

  // 2. Collect all unique curated assets we will convert to WebP
  const uniqueAssets = new Map(); // assetKey -> { bytes, meta }
  function registerCandidate(entry) {
    if (entry.localFile) {
      if (!uniqueAssets.has(entry.assetKey)) {
        uniqueAssets.set(entry.assetKey, {
          assetKey: entry.assetKey,
          localFile: entry.localFile,
          source: entry.source,
          author: entry.author,
          license: entry.license,
          licenseUrl: entry.licenseUrl,
          note: entry.note,
        });
      }
      return entry.assetKey;
    }
    const cand = byCode.get(entry.code);
    assert.ok(cand, `Missing candidate code ${entry.code}`);
    const assetKey = `curated-${entry.code.toLowerCase()}`;
    if (!uniqueAssets.has(assetKey)) {
      uniqueAssets.set(assetKey, {
        assetKey,
        thumbUrl: cand.thumbUrl,
        source: cand.source,
        author: cand.author,
        license: cand.license,
        licenseUrl: cand.licenseUrl,
        file: cand.file,
        note: entry.note,
      });
    }
    return assetKey;
  }

  for (const list of Object.values(APPROVED_ARTISTS)) {
    for (const item of list) registerCandidate(item);
  }
  for (const list of Object.values(APPROVED_GENRES)) {
    for (const item of list) registerCandidate(item);
  }

  console.log(`Downloading and converting ${uniqueAssets.size} visually inspected unique photographs to WebP...`);

  // 3. Download full JPEGs & convert to WebP (480w and 1280w) using Playwright
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const converted = new Map(); // assetKey -> { variants, src, srcSet, meta }

  try {
    let n = 0;
    for (const [assetKey, meta] of uniqueAssets.entries()) {
      const bytes = meta.localFile
        ? await readFile(meta.localFile)
        : await fetchFullJpeg(meta.thumbUrl, assetKey);
      assert.ok(bytes && bytes.length > 5000, `Failed to load verified asset ${assetKey}`);

      const encodings = await page.evaluate(async raw => {
        const bin = atob(raw);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const bitmap = await createImageBitmap(new Blob([arr], { type: 'image/jpeg' }));
        const widths = [...new Set([Math.min(480, bitmap.width), Math.min(1280, bitmap.width)])];
        return widths.map(width => {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = Math.round(bitmap.height * width / bitmap.width);
          canvas.getContext('2d').drawImage(bitmap, 0, 0, width, canvas.height);
          return { width, height: canvas.height, data: canvas.toDataURL('image/webp', 0.85).split(',')[1] };
        });
      }, bytes.toString('base64'));

      const variants = [];
      for (const { width, height, data } of encodings) {
        const fname = `${assetKey}-${width}.webp`;
        const output = Buffer.from(data, 'base64');
        assert.equal(output.subarray(8, 12).toString(), 'WEBP');
        await writeFile(`${FOLDER}/${fname}`, output);
        variants.push({
          width,
          height,
          src: `/img/national-024/${fname}`,
          bytes: output.length,
          sha256: createHash('sha256').update(output).digest('hex'),
        });
      }
      converted.set(assetKey, {
        variants,
        src: variants.at(-1).src,
        srcSet: variants.map(v => `${v.src} ${v.width}w`).join(', '),
        meta,
      });
      n++;
      if (n % 20 === 0 || n === uniqueAssets.size) {
        console.log(`  Converted ${n}/${uniqueAssets.size} verified assets to WebP.`);
      }
    }
  } finally {
    await browser.close();
  }

  // 4. Rebuild manifest (national-media.json) and matriz-fotografica.json cleanly
  const manifest = {};
  const artistSeq = new Map();
  const genreSeq = new Map();
  const statusCounts = {
    'Fotografía del artista verificada': 0,
    'Fotografía del concierto verificada': 0,
    'Fotografía referencial del espectáculo': 0,
    'Pendiente de material autorizado': 0,
  };

  for (const row of matriz) {
    // Original 20 F2.1 events (already verified & tested by unit tests)
    if (row.cover) {
      row.validationStatus = row.kind === 'artist'
        ? 'Fotografía del artista verificada'
        : 'Fotografía referencial del espectáculo';
      row.visualInspection = 'Verificada en catálogo F2.1 original (frontend/src/data/photography.ts).';
      statusCounts[row.validationStatus]++;
      continue;
    }

    // Check if PENDING real artist
    if (PENDING_ARTISTS[row.artist]) {
      const reason = PENDING_ARTISTS[row.artist];
      manifest[row.id] = {
        pending: true,
        kind: 'pending',
        alt: `${row.artist} · Material fotográfico autorizado pendiente de revisión`,
        reason,
      };
      row.kind = 'pending';
      row.validationStatus = 'Pendiente de material autorizado';
      row.visualInspection = reason;
      row.author = 'Pendiente de autorización';
      row.source = '';
      row.license = 'Pendiente';
      row.licenseUrl = '';
      row.details = `/img/national-024/creditos.html#${row.id}`;
      row.changes = 'Sin imagen sustituta: caso reservado para fotografía autorizada del artista.';
      row.position = '50% 50%';
      row.variants = [];
      row.quality = 'Pendiente de material fotográfico autorizado del artista';
      statusCounts['Pendiente de material autorizado']++;
      continue;
    }

    // Verified real artist
    if (APPROVED_ARTISTS[row.artist]) {
      const pool = APPROVED_ARTISTS[row.artist];
      const idx = artistSeq.get(row.artist) || 0;
      artistSeq.set(row.artist, idx + 1);
      const picked = pool[idx % pool.length];
      const assetKey = picked.assetKey || `curated-${picked.code.toLowerCase()}`;
      const asset = converted.get(assetKey);
      const credit = {
        author: asset.meta.author,
        source: asset.meta.source,
        license: asset.meta.license,
        licenseUrl: asset.meta.licenseUrl,
        details: `/img/national-024/creditos.html#${row.id}`,
        changes: 'Redimensionado y conversión a WebP local. Recorte visual adaptable en la interfaz.',
      };
      const alt = `${row.artist} · Fotografía verificada de presentación anterior (evento académico DEMO)`;
      manifest[row.id] = {
        src: asset.src,
        srcSet: asset.srcSet,
        position: picked.pos,
        kind: 'artist',
        alt,
        credit,
      };
      row.kind = 'artist';
      row.validationStatus = picked.status;
      row.visualInspection = `Inspeccionada visualmente (${picked.code || assetKey}): ${picked.note}`;
      row.author = credit.author;
      row.source = credit.source;
      row.license = credit.license;
      row.licenseUrl = credit.licenseUrl;
      row.details = credit.details;
      row.changes = credit.changes;
      row.position = picked.pos;
      row.variants = asset.variants;
      row.quality = `${picked.status}; inspección visual y documental aprobada`;
      statusCounts[picked.status]++;
      continue;
    }

    // Collective / regional event -> clean editorial name + verified referential concert photo
    const pool = APPROVED_GENRES[row.category];
    assert.ok(pool && pool.length > 0, `No approved genre pool for ${row.category} (${row.id})`);
    const idx = genreSeq.get(row.category) || 0;
    genreSeq.set(row.category, idx + 1);
    const picked = pool[idx % pool.length];
    const assetKey = `curated-${picked.code.toLowerCase()}`;
    const asset = converted.get(assetKey);
    const { displayTitle, displayArtist } = cleanEditorialForCollective(row, idx);
    const credit = {
      author: asset.meta.author,
      source: asset.meta.source,
      license: asset.meta.license,
      licenseUrl: asset.meta.licenseUrl,
      details: `/img/national-024/creditos.html#${row.id}`,
      changes: 'Redimensionado y conversión a WebP local. Fotografía referencial de espectáculo del mismo género.',
    };
    const alt = `Fotografía referencial de concierto · ${row.category} (simulación académica DEMO)`;

    manifest[row.id] = {
      src: asset.src,
      srcSet: asset.srcSet,
      position: picked.pos,
      kind: 'environment',
      alt,
      displayTitle,
      displayArtist,
      credit,
    };

    row.originalTitle = row.originalTitle || row.title;
    row.originalArtist = row.originalArtist || row.artist;
    row.title = displayTitle;
    row.artist = displayArtist;
    row.kind = 'environment';
    row.validationStatus = 'Fotografía referencial del espectáculo';
    row.visualInspection = `Inspeccionada visualmente (${picked.code}): ${picked.note}`;
    row.author = credit.author;
    row.source = credit.source;
    row.license = credit.license;
    row.licenseUrl = credit.licenseUrl;
    row.details = credit.details;
    row.changes = credit.changes;
    row.position = picked.pos;
    row.variants = asset.variants;
    row.quality = 'Fotografía referencial del espectáculo verificada visualmente';
    statusCounts['Fotografía referencial del espectáculo']++;
  }

  // 5. Write national-media.json, matriz-fotografica.json, audit-medios.json, creditos.html
  await writeFile('frontend/src/data/national-media.json', JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(`${PHASE}/evidencias/matriz-fotografica.json`, JSON.stringify(matriz, null, 2) + '\n');
  await writeFile(`${PHASE}/evidencias/audit-medios.json`, JSON.stringify({
    publicationCount: matriz.length,
    uniqueVerifiedWebpAssets: converted.size,
    validationStatus: statusCounts,
    types: {
      illustration: 0,
      aiGenerated: 0,
      artist: matriz.filter(r => r.kind === 'artist').length,
      environment: matriz.filter(r => r.kind === 'environment').length,
      pending: matriz.filter(r => r.kind === 'pending').length,
    },
    pendingArtists: Object.keys(PENDING_ARTISTS),
    pendingEventsCount: statusCounts['Pendiente de material autorizado'],
    visuallyInspected: true,
    productOwnerReviewRequired: true,
  }, null, 2) + '\n');

  const creditItems = matriz
    .filter(r => manifest[r.id])
    .map(r => {
      const m = manifest[r.id];
      if (m.pending) {
        return `<li id="${escapeHtml(r.id)}"><strong>${escapeHtml(r.title)}</strong> (${escapeHtml(r.artist)}) — <em>Pendiente de material autorizado</em>. ${escapeHtml(m.reason)}</li>`;
      }
      return `<li id="${escapeHtml(r.id)}"><strong>${escapeHtml(r.title)}</strong> (${escapeHtml(r.artist)}) — ${escapeHtml(r.validationStatus)} · ${escapeHtml(m.credit.author)} · <a href="${escapeHtml(m.credit.source)}">Fuente original</a> · <a href="${escapeHtml(m.credit.licenseUrl)}">${escapeHtml(m.credit.license)}</a>. ${escapeHtml(r.visualInspection)}</li>`;
    });

  await writeFile(
    `${FOLDER}/creditos.html`,
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Créditos fotográficos verificados · AFORO</title></head><body><main><h1>Créditos del catálogo fotográfico curado y verificado (200 eventos)</h1><p>Todas las fotografías aprobadas fueron verificadas documental y visualmente para simulaciones académicas DEMO sin afiliación ni venta oficial. Los artistas sin material libre autorizado figuran explícitamente como pendientes.</p><ul>\n${creditItems.join('\n')}\n</ul></main></body></html>\n`
  );

  // 6. Generate 200-cover visual review HTML gallery with status filters and full inspection metadata
  const cards = matriz.map((r, idx) => {
    const imgSrc = r.cover
      ? `../../../frontend/public${r.cover}`
      : (r.variants?.[0]?.src ? `../../../frontend/public${r.variants[0].src}` : '');
    const st = r.validationStatus;
    const cls = st === 'Fotografía del artista verificada' ? 'st-artist'
      : st === 'Fotografía del concierto verificada' ? 'st-concert'
      : st === 'Fotografía referencial del espectáculo' ? 'st-ref'
      : 'st-pending';
    const thumbHtml = imgSrc
      ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(r.title)}" loading="lazy" style="object-position:${escapeHtml(r.position || '50% 40%')}">`
      : `<div class="pending-box"><span>PENDIENTE DE MATERIAL AUTORIZADO</span><small>${escapeHtml(r.artist)}</small></div>`;
    const sourceHtml = r.source
      ? `<a href="${escapeHtml(r.source)}" target="_blank" rel="noreferrer">Fuente original (${escapeHtml(r.license)})</a>`
      : `<span>Sin fuente autorizada libre</span>`;

    return `<article class="card" data-status="${escapeHtml(st)}">
      <div class="thumb">${thumbHtml}</div>
      <div class="meta">
        <span class="badge ${cls}">#${idx + 1} · ${escapeHtml(st)}</span>
        <h3>${escapeHtml(r.title)}</h3>
        <p class="artist"><strong>${escapeHtml(r.artist)}</strong> · <em>${escapeHtml(r.category)}</em> · <code>${escapeHtml(r.id)}</code></p>
        <p class="note">${escapeHtml(r.visualInspection || '')}</p>
        <p class="credit">${escapeHtml(r.author)} · ${sourceHtml}</p>
      </div>
    </article>`;
  });

  const galleryHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>AFORO · Galería de revisión visual curada (200 portadas)</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#0d0e12;color:#f3f4f6;margin:0;padding:24px}
    header{max-width:1520px;margin:0 auto 20px;border-bottom:1px solid #262934;padding-bottom:16px}
    h1{margin:0 0 8px;font-size:1.55rem}
    .sub{margin:0 0 14px;color:#94a3b8;font-size:.9rem}
    .stats{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px}
    .pill{border:1px solid #334155;background:#161822;color:#e2e8f0;padding:6px 12px;border-radius:999px;font-size:.82rem;cursor:pointer}
    .pill.active{background:#2563eb;border-color:#3b82f6;color:#fff}
    .grid{max-width:1520px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:16px}
    .card{background:#161822;border:1px solid #262934;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
    .card.hidden{display:none}
    .thumb{aspect-ratio:16/10;background:#0a0b0e;overflow:hidden}
    .thumb img{width:100%;height:100%;object-fit:cover;display:block}
    .pending-box{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:repeating-linear-gradient(45deg,#18181b,#18181b 10px,#232329 10px,#232329 20px);color:#fbbf24;text-align:center;padding:12px;box-sizing:border-box}
    .pending-box span{font-size:.74rem;font-weight:700;letter-spacing:.05em}
    .pending-box small{color:#cbd5e1;font-size:.82rem}
    .meta{padding:11px 13px;display:flex;flex-direction:column;gap:5px}
    .badge{display:inline-block;width:fit-content;font-size:.68rem;font-weight:700;padding:3px 8px;border-radius:999px;text-transform:uppercase;letter-spacing:.03em}
    .st-artist{background:#14532d;color:#bbf7d0}
    .st-concert{background:#065f46;color:#a7f3d0}
    .st-ref{background:#1e3a8a;color:#bfdbfe}
    .st-pending{background:#78350f;color:#fde68a}
    h3{margin:2px 0 0;font-size:.92rem;line-height:1.28}
    .artist{margin:0;font-size:.78rem;color:#cbd5e1}
    .artist code{font-size:.7rem;color:#64748b}
    .note{margin:0;font-size:.73rem;color:#a1a1aa;line-height:1.35}
    .credit{margin:2px 0 0;font-size:.72rem;color:#94a3b8}
    .credit a{color:#93c5fd;text-decoration:none}
  </style>
</head>
<body>
  <header>
    <h1>AFORO · Galería de revisión visual de las 200 portadas (Curaduría verificada)</h1>
    <p class="sub">Simulaciones académicas DEMO · Cero ilustraciones · Cero imágenes IA · Inspección visual multimodal completada · Pendiente de aprobación del Product Owner.</p>
    <div class="stats">
      <button class="pill active" onclick="filterCards('ALL', this)">Todos (${matriz.length})</button>
      <button class="pill" onclick="filterCards('Fotografía del concierto verificada', this)">Concierto verificado (${statusCounts['Fotografía del concierto verificada']})</button>
      <button class="pill" onclick="filterCards('Fotografía del artista verificada', this)">Artista verificado (${statusCounts['Fotografía del artista verificada']})</button>
      <button class="pill" onclick="filterCards('Fotografía referencial del espectáculo', this)">Referencial del espectáculo (${statusCounts['Fotografía referencial del espectáculo']})</button>
      <button class="pill" onclick="filterCards('Pendiente de material autorizado', this)">Pendiente de material autorizado (${statusCounts['Pendiente de material autorizado']})</button>
    </div>
  </header>
  <section class="grid" id="grid">
    ${cards.join('\n')}
  </section>
  <script>
    function filterCards(status, btn) {
      document.querySelectorAll('.pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.card').forEach(c => {
        c.classList.toggle('hidden', status !== 'ALL' && c.dataset.status !== status);
      });
    }
  </script>
</body>
</html>\n`;

  await writeFile(`${PHASE}/evidencias/galeria-200-portadas.html`, galleryHtml);
  console.log('CURATION COMPLETE:', statusCounts);
}

main().catch(err => { console.error(err); process.exitCode = 1; });

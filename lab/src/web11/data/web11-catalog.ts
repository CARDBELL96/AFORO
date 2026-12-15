// Catálogo nacional DEMO aislado para AFORO Web 1.1 — Evolution Lab.
// Preserva los 20 eventos base de AFORO Web 1.0 y añade 400 eventos sintéticos deterministas
// según la matriz territorial de Spec Kit 018 (doc. 06 y 07): 26 unidades territoriales = 400 exactos.
import { EVENTS, type Accent, type AforoEvent, type GenreId } from './events.ts';

export interface TerritoryCityDef {
  city: string;
  province: string;
  district: string;
  ubigeo: string;
  venue: string;
}

export interface TerritoryQuota {
  id: string;
  ubigeo: string;
  unit: string;
  department: string;
  macro: string;
  cities: readonly TerritoryCityDef[];
  count: number;
}

export const TERRITORY_QUOTAS: readonly TerritoryQuota[] = [
  {
    id: 'lima-metro', ubigeo: '1501', unit: 'Lima Metropolitana', department: 'Lima', macro: 'Costa Centro', count: 80,
    cities: [
      { city: 'Lima', province: 'Lima', district: 'Barranco', ubigeo: '150104', venue: 'Sótano 1501 · Barranco' },
      { city: 'Lima', province: 'Lima', district: 'Miraflores', ubigeo: '150122', venue: 'Salón Neblina · Malecón' },
      { city: 'Lima', province: 'Lima', district: 'Cercado de Lima', ubigeo: '150101', venue: 'Coliseo Arcoíris · Centro' },
      { city: 'Lima', province: 'Lima', district: 'San Miguel', ubigeo: '150136', venue: 'Explanada Costa Sur' },
      { city: 'Lima', province: 'Lima', district: 'Santiago de Surco', ubigeo: '150140', venue: 'Auditorio del Sur' },
    ],
  },
  {
    id: 'cusco', ubigeo: '08', unit: 'Cusco', department: 'Cusco', macro: 'Sierra Sur', count: 30,
    cities: [
      { city: 'Cusco', province: 'Cusco', district: 'Cusco', ubigeo: '080101', venue: 'Patio Piedra Viva' },
      { city: 'Cusco', province: 'Cusco', district: 'Wanchaq', ubigeo: '080108', venue: 'Teatro del Valle' },
      { city: 'Urubamba', province: 'Urubamba', district: 'Urubamba', ubigeo: '081301', venue: 'Explanada Sagrada' },
    ],
  },
  {
    id: 'arequipa', ubigeo: '04', unit: 'Arequipa', department: 'Arequipa', macro: 'Sierra/Costa Sur', count: 26,
    cities: [
      { city: 'Arequipa', province: 'Arequipa', district: 'Arequipa', ubigeo: '040101', venue: 'Claustro del Eco · Sillar' },
      { city: 'Arequipa', province: 'Arequipa', district: 'Yanahuara', ubigeo: '040126', venue: 'Mirador Sonoro' },
      { city: 'Chivay', province: 'Caylloma', district: 'Chivay', ubigeo: '040501', venue: 'Mirador del Cóndor · Colca' },
    ],
  },
  {
    id: 'la-libertad', ubigeo: '13', unit: 'La Libertad', department: 'La Libertad', macro: 'Costa Norte', count: 22,
    cities: [
      { city: 'Trujillo', province: 'Trujillo', district: 'Trujillo', ubigeo: '130101', venue: 'Teatro Norte Vivo' },
      { city: 'Huanchaco', province: 'Trujillo', district: 'Huanchaco', ubigeo: '130104', venue: 'Playa de las Totoras' },
    ],
  },
  {
    id: 'piura', ubigeo: '20', unit: 'Piura', department: 'Piura', macro: 'Costa Norte', count: 20,
    cities: [
      { city: 'Piura', province: 'Piura', district: 'Piura', ubigeo: '200101', venue: 'Explanada Sol del Norte' },
      { city: 'Máncora', province: 'Talara', district: 'Máncora', ubigeo: '200704', venue: 'Arena del Pacífico' },
    ],
  },
  {
    id: 'ayacucho', ubigeo: '05', unit: 'Ayacucho', department: 'Ayacucho', macro: 'Sierra Centro-Sur', count: 18,
    cities: [
      { city: 'Ayacucho', province: 'Huamanga', district: 'Ayacucho', ubigeo: '050101', venue: 'Plaza de los Arcos · Huamanga' },
      { city: 'Huanta', province: 'Huanta', district: 'Huanta', ubigeo: '050401', venue: 'Anfiteatro Esmeralda' },
    ],
  },
  {
    id: 'puno', ubigeo: '21', unit: 'Puno', department: 'Puno', macro: 'Sierra Sur', count: 16,
    cities: [
      { city: 'Puno', province: 'Puno', district: 'Puno', ubigeo: '210101', venue: 'Explanada Totora · Titicaca' },
      { city: 'Juliaca', province: 'San Roman', district: 'Juliaca', ubigeo: '211101', venue: 'Coliseo Altiplano' },
    ],
  },
  {
    id: 'ica', ubigeo: '11', unit: 'Ica', department: 'Ica', macro: 'Costa Sur', count: 16,
    cities: [
      { city: 'Ica', province: 'Ica', district: 'Ica', ubigeo: '110101', venue: 'Bodega del Sol' },
      { city: 'Paracas', province: 'Pisco', district: 'Paracas', ubigeo: '110505', venue: 'Bahía Sonora' },
      { city: 'Chincha Alta', province: 'Chincha', district: 'Chincha Alta', ubigeo: '110201', venue: 'Patio del Cajón' },
    ],
  },
  {
    id: 'lambayeque', ubigeo: '14', unit: 'Lambayeque', department: 'Lambayeque', macro: 'Costa Norte', count: 16,
    cities: [
      { city: 'Chiclayo', province: 'Chiclayo', district: 'Chiclayo', ubigeo: '140101', venue: 'Explanada Sipán' },
      { city: 'Pimentel', province: 'Chiclayo', district: 'Pimentel', ubigeo: '140112', venue: 'Muelle de la Brisa' },
    ],
  },
  {
    id: 'junin', ubigeo: '12', unit: 'Junín', department: 'Junín', macro: 'Sierra/Selva Centro', count: 16,
    cities: [
      { city: 'Huancayo', province: 'Huancayo', district: 'Huancayo', ubigeo: '120101', venue: 'Coliseo del Mantaro' },
      { city: 'Tarma', province: 'Tarma', district: 'Tarma', ubigeo: '120701', venue: 'Jardín Acústico' },
    ],
  },
  {
    id: 'cajamarca', ubigeo: '06', unit: 'Cajamarca', department: 'Cajamarca', macro: 'Sierra Norte', count: 14,
    cities: [{ city: 'Cajamarca', province: 'Cajamarca', district: 'Cajamarca', ubigeo: '060101', venue: 'Patio Cumbe' }],
  },
  {
    id: 'callao', ubigeo: '07', unit: 'Callao', department: 'Callao', macro: 'Costa Centro', count: 14,
    cities: [
      { city: 'Callao', province: 'Callao', district: 'Callao', ubigeo: '070101', venue: 'Patio Monumental del Puerto' },
      { city: 'La Punta', province: 'Callao', district: 'La Punta', ubigeo: '070105', venue: 'Malecón de la Bruma' },
    ],
  },
  {
    id: 'ancash', ubigeo: '02', unit: 'Áncash', department: 'Áncash', macro: 'Sierra/Costa Norte', count: 14,
    cities: [
      { city: 'Huaraz', province: 'Huaraz', district: 'Huaraz', ubigeo: '020101', venue: 'Anfiteatro Cordillera' },
      { city: 'Chimbote', province: 'Santa', district: 'Chimbote', ubigeo: '021801', venue: 'Bahía Cultural' },
    ],
  },
  {
    id: 'loreto', ubigeo: '16', unit: 'Loreto', department: 'Loreto', macro: 'Selva Norte', count: 12,
    cities: [{ city: 'Iquitos', province: 'Maynas', district: 'Iquitos', ubigeo: '160101', venue: 'Muelle Umbral · Amazonas' }],
  },
  {
    id: 'lima-prov', ubigeo: 'LP-15', unit: 'Lima Provincias', department: 'Lima', macro: 'Costa/Sierra Centro', count: 10,
    cities: [
      { city: 'Huacho', province: 'Huaura', district: 'Huacho', ubigeo: '150801', venue: 'Explanada Huaura' },
      { city: 'Lunahuaná', province: 'Cañete', district: 'Lunahuaná', ubigeo: '150508', venue: 'Valle del Río' },
    ],
  },
  {
    id: 'san-martin', ubigeo: '22', unit: 'San Martín', department: 'San Martín', macro: 'Selva Norte', count: 10,
    cities: [
      { city: 'Tarapoto', province: 'San Martin', district: 'Tarapoto', ubigeo: '220901', venue: 'Escenario Palmeras' },
      { city: 'Moyobamba', province: 'Moyobamba', district: 'Moyobamba', ubigeo: '220101', venue: 'Patio Orquídea' },
    ],
  },
  {
    id: 'tacna', ubigeo: '23', unit: 'Tacna', department: 'Tacna', macro: 'Costa Sur', count: 8,
    cities: [{ city: 'Tacna', province: 'Tacna', district: 'Tacna', ubigeo: '230101', venue: 'Teatro Heroico Sur' }],
  },
  {
    id: 'huanuco', ubigeo: '10', unit: 'Huánuco', department: 'Huánuco', macro: 'Sierra/Selva Centro', count: 8,
    cities: [
      { city: 'Huánuco', province: 'Huanuco', district: 'Huánuco', ubigeo: '100101', venue: 'Patio Pillco Mozo' },
      { city: 'Tingo María', province: 'Leoncio Prado', district: 'Rupa-Rupa', ubigeo: '100601', venue: 'Bosque Sonoro' },
    ],
  },
  {
    id: 'ucayali', ubigeo: '25', unit: 'Ucayali', department: 'Ucayali', macro: 'Selva Centro', count: 7,
    cities: [{ city: 'Pucallpa', province: 'Coronel Portillo', district: 'Callería', ubigeo: '250101', venue: 'Malecón Yarinacocha' }],
  },
  {
    id: 'amazonas', ubigeo: '01', unit: 'Amazonas', department: 'Amazonas', macro: 'Selva/Sierra Norte', count: 7,
    cities: [{ city: 'Chachapoyas', province: 'Chachapoyas', district: 'Chachapoyas', ubigeo: '010101', venue: 'Plaza de las Nubes' }],
  },
  {
    id: 'apurimac', ubigeo: '03', unit: 'Apurímac', department: 'Apurímac', macro: 'Sierra Sur', count: 6,
    cities: [{ city: 'Abancay', province: 'Abancay', district: 'Abancay', ubigeo: '030101', venue: 'Auditorio Ampay' }],
  },
  {
    id: 'moquegua', ubigeo: '18', unit: 'Moquegua', department: 'Moquegua', macro: 'Costa/Sierra Sur', count: 6,
    cities: [{ city: 'Moquegua', province: 'Mariscal Nieto', district: 'Moquegua', ubigeo: '180101', venue: 'Casa del Valle' }],
  },
  {
    id: 'tumbes', ubigeo: '24', unit: 'Tumbes', department: 'Tumbes', macro: 'Costa Norte', count: 6,
    cities: [{ city: 'Tumbes', province: 'Tumbes', district: 'Tumbes', ubigeo: '240101', venue: 'Paseo de los Manglares' }],
  },
  {
    id: 'huancavelica', ubigeo: '09', unit: 'Huancavelica', department: 'Huancavelica', macro: 'Sierra Centro', count: 6,
    cities: [{ city: 'Huancavelica', province: 'Huancavelica', district: 'Huancavelica', ubigeo: '090101', venue: 'Patio de las Tijeras' }],
  },
  {
    id: 'pasco', ubigeo: '19', unit: 'Pasco', department: 'Pasco', macro: 'Sierra/Selva Centro', count: 6,
    cities: [{ city: 'Oxapampa', province: 'Oxapampa', district: 'Oxapampa', ubigeo: '190301', venue: 'Bosque de Neblina' }],
  },
  {
    id: 'madre-de-dios', ubigeo: '17', unit: 'Madre de Dios', department: 'Madre de Dios', macro: 'Selva Sur', count: 6,
    cities: [{ city: 'Puerto Maldonado', province: 'Tambopata', district: 'Tambopata', ubigeo: '170101', venue: 'Ribera Tambopata' }],
  },
];

// 16 piezas visuales verificadas (10 obras /media/claude/ + 6 fotografías CC BY de archivo) para evitar afiches repetitivos
const ART_POOL: Record<GenreId, readonly string[]> = {
  electronica: ['/media/claude/selva-electrica.jpg', '/media/claude/altiplano-sub.jpg', '/media/signal-640.webp', '/media/club-640.webp'],
  'rock-indie': ['/media/claude/ritual-sillar.jpg', '/media/claude/costa-riot.jpg', '/media/claude/eco-huanchaco.jpg', '/media/indie-640.webp', '/media/pulse-640.webp'],
  cultura: ['/media/claude/huamanga-carnaval.jpg', '/media/claude/viento-wititi.jpg', '/media/local-640.webp', '/media/culture-640.webp'],
  'cumbia-chicha': ['/media/claude/cumbia-cosmica.jpg', '/media/culture-640.webp', '/media/claude/huamanga-carnaval.jpg', '/media/local-640.webp'],
  festivales: ['/media/claude/viento-wititi.jpg', '/media/claude/selva-electrica.jpg', '/media/pulse-640.webp', '/media/claude/cumbia-cosmica.jpg'],
  urbana: ['/media/claude/barrio-cromado.jpg', '/media/claude/costa-riot.jpg', '/media/club-640.webp', '/media/signal-640.webp'],
  fiestas: ['/media/claude/jazz-malecon.jpg', '/media/claude/barrio-cromado.jpg', '/media/club-640.webp', '/media/pulse-640.webp'],
};

const GENRE_ACCENT: Record<GenreId, Accent> = {
  electronica: 'lime',
  'rock-indie': 'cream',
  cultura: 'amber',
  'cumbia-chicha': 'orange',
  festivales: 'teal',
  urbana: 'magenta',
  fiestas: 'cyan',
};

const PREFIXES: Record<GenreId, readonly string[]> = {
  electronica: ['Frecuencia', 'Pulso', 'Órbita', 'Alba', 'Sub-Bajo'],
  'rock-indie': ['Ritual', 'Eco', 'Sesión', 'Claustro', 'Ruido'],
  cultura: ['Carnaval', 'Memoria', 'Comparsa', 'Retablo', 'Encuentro'],
  'cumbia-chicha': ['Cumbia', 'Noche Tropical', 'Órbita Chicha', 'Fiesta', 'Banda'],
  festivales: ['Festival', 'Travesía', 'Cumbre', 'Marea', 'Solsticio'],
  urbana: ['Barrio Cromado', 'Cypher', 'Bloque', 'Flujo', 'Asfalto'],
  fiestas: ['Salón', 'Peña', 'Noche de Sala', 'Jarana', 'Malecón'],
};

const SUFFIXES = ['Vivo', 'Nocturno', 'del Sur', 'en Movimiento', 'Regional', 'de Madrugada', 'Abierto', 'Eléctrico'] as const;
const ARTISTS_A = ['Ensamble', 'Colectivo', 'Orquesta', 'Trío', 'Proyecto', 'Comparsa', 'Sistema Sonoro'] as const;
const GENRE_WEIGHTS: readonly GenreId[] = [
  'cultura', 'cultura', 'cumbia-chicha', 'cumbia-chicha', 'rock-indie', 'rock-indie',
  'festivales', 'fiestas', 'urbana', 'electronica',
];

function seeded(seed: number) {
  let s = seed >>> 0;
  return (limit: number) => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return Math.floor((s / 4294967296) * limit);
  };
}

function futureIso(offsetDays: number, hour: number, minute: number): string {
  const base = new Date();
  const target = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + offsetDays));
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-05:00`;
}

export interface Web11EventMeta {
  department: string;
  territoryUnit: string;
  province: string;
  district: string;
  ubigeo: string;
  isSyntheticDemo: boolean;
  isFree: boolean;
  isLocalTalent: boolean;
}

const META_BY_ID = new Map<string, Web11EventMeta>();

export function eventMeta(id: string): Web11EventMeta | undefined {
  return META_BY_ID.get(id);
}

function resolveCityReference(cityName: string): { quota: TerritoryQuota; place: TerritoryCityDef } | null {
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const target = norm(cityName);
  for (const quota of TERRITORY_QUOTAS) {
    const place = quota.cities.find((c) => norm(c.city) === target);
    if (place) return { quota, place };
  }
  return null;
}

// 10 eventos emblemáticos del CircularCarousel (con los 10 afiches originales de /media/claude/)
const FEATURED_SHOWCASE_DEFS: readonly {
  slug: string; title: string; kicker: string; artist: string; genre: GenreId; city: string; district: string;
  department: string; ubigeo: string; venue: string; price: number; offset: number; hour: number; art: string; tags: string[];
}[] = [
  { slug: 'selva-electrica-iquitos', title: 'Selva Eléctrica', kicker: 'Rave flotante sobre el río negro amazónico.', artist: 'Kaapi Sound System · Nauta Pulse', genre: 'electronica', city: 'Iquitos', district: 'Iquitos', department: 'Loreto', ubigeo: '160101', venue: 'Muelle Umbral', price: 120, offset: 9, hour: 22, art: '/media/claude/selva-electrica.jpg', tags: ['electrónica', 'amazonía', 'live modular'] },
  { slug: 'costa-riot-barranco', title: 'Costa Riot', kicker: 'Distorsión con disciplina en el sótano.', artist: 'Fotocopia · Las Ruinas · Malecón Hostil', genre: 'rock-indie', city: 'Lima', district: 'Barranco', department: 'Lima', ubigeo: '150104', venue: 'Sótano 1501', price: 35, offset: 5, hour: 21, art: '/media/claude/costa-riot.jpg', tags: ['underground', 'punk', 'rock', 'sótano'] },
  { slug: 'ritual-sillar-arequipa', title: 'Ritual de Sillar', kicker: 'Canciones íntimas bajo arcos de piedra blanca.', artist: 'Las Horas Blancas · Misti Ortega', genre: 'rock-indie', city: 'Arequipa', district: 'Arequipa', department: 'Arequipa', ubigeo: '040101', venue: 'Claustro del Eco', price: 65, offset: 16, hour: 19, art: '/media/claude/ritual-sillar.jpg', tags: ['indie', 'sillar', 'acústico'] },
  { slug: 'huamanga-viva-ayacucho', title: 'Huamanga Viva', kicker: 'Carnaval, charango y memoria en comparsa. Ingreso libre DEMO.', artist: 'Comparsa Qori Tika · Charangos del Barrio', genre: 'cultura', city: 'Ayacucho', district: 'Ayacucho', department: 'Ayacucho', ubigeo: '050101', venue: 'Plaza de los Arcos', price: 0, offset: 23, hour: 15, art: '/media/claude/huamanga-carnaval.jpg', tags: ['carnaval', 'cultura', 'gratis', 'talento local'] },
  { slug: 'altiplano-sub-puno', title: 'Altiplano Sub', kicker: 'Frecuencias graves a 3 812 m frente al Titicaca.', artist: 'Uros Modular · Siku Delay · Wiñay Bass', genre: 'electronica', city: 'Puno', district: 'Puno', department: 'Puno', ubigeo: '210101', venue: 'Explanada Totora', price: 90, offset: 31, hour: 6, art: '/media/claude/altiplano-sub.jpg', tags: ['electrónica', 'altiplano', 'titicaca'] },
  { slug: 'cumbia-cosmica-lima', title: 'Cumbia Cósmica', kicker: 'Psicodelia tropical en órbita fluorescente.', artist: 'Los Planetas del Rímac · Orquesta Sol Fluor', genre: 'cumbia-chicha', city: 'Lima', district: 'Cercado de Lima', department: 'Lima', ubigeo: '150101', venue: 'Coliseo Arcoíris', price: 55, offset: 12, hour: 20, art: '/media/claude/cumbia-cosmica.jpg', tags: ['cumbia', 'chicha', 'psicodelia'] },
  { slug: 'jazz-malecon-miraflores', title: 'Jazz de Malecón', kicker: 'Saxofón, niebla marina y acantilado.', artist: 'Trío Garúa · Elena Paredes Cuarteto', genre: 'fiestas', city: 'Lima', district: 'Miraflores', department: 'Lima', ubigeo: '150122', venue: 'Salón Neblina', price: 80, offset: 19, hour: 21, art: '/media/claude/jazz-malecon.jpg', tags: ['jazz', 'acústico', 'sala'] },
  { slug: 'barrio-cromado-callao', title: 'Barrio Cromado', kicker: 'Rimas en metal líquido y pulso portuario.', artist: 'MC Bellavista · La Punta Crew', genre: 'urbana', city: 'Callao', district: 'Callao', department: 'Callao', ubigeo: '070101', venue: 'Patio Monumental', price: 45, offset: 27, hour: 20, art: '/media/claude/barrio-cromado.jpg', tags: ['urbano', 'freestyle', 'callao'] },
  { slug: 'viento-wititi-colca', title: 'Viento Wititi', kicker: 'Fusión electroacústica sobre el cañón del Colca.', artist: 'Ensamble Colca · Kuntur Electroacústico', genre: 'festivales', city: 'Chivay', district: 'Chivay', department: 'Arequipa', ubigeo: '040501', venue: 'Mirador del Cóndor', price: 70, offset: 44, hour: 16, art: '/media/claude/viento-wititi.jpg', tags: ['fusión', 'colca', 'cultura'] },
  { slug: 'eco-huanchaco-trujillo', title: 'Eco Huanchaco', kicker: 'Indie de atardecer entre caballitos de totora.', artist: 'Caballitos · Marea Lila · Los Domingos', genre: 'rock-indie', city: 'Huanchaco', district: 'Huanchaco', department: 'La Libertad', ubigeo: '130104', venue: 'Playa de las Totoras', price: 50, offset: 37, hour: 18, art: '/media/claude/eco-huanchaco.jpg', tags: ['indie', 'costa norte', 'atardecer'] },
];

let cachedCatalog: AforoEvent[] | null = null;

export function buildWeb11Catalog(): AforoEvent[] {
  if (cachedCatalog) return cachedCatalog;
  META_BY_ID.clear();

  // 1. Conservar íntegros los 20 eventos base de AFORO Web 1.0 resolviendo su departamento, provincia y UBIGEO oficial sin defaults de Lima
  for (const base of EVENTS) {
    const resolved = resolveCityReference(base.city);
    if (!resolved) {
      throw new Error(`Ciudad base sin mapeo territorial verificado: ${base.city}`);
    }
    const baseUbigeo = resolved.quota.id === 'lima-metro' ? '150101' : resolved.place.ubigeo;
    META_BY_ID.set(base.id, {
      department: resolved.quota.department,
      territoryUnit: resolved.quota.unit,
      province: resolved.place.province,
      district: resolved.place.district,
      ubigeo: baseUbigeo,
      isSyntheticDemo: false,
      isFree: false,
      isLocalTalent: base.genre === 'cultura' || base.genre === 'cumbia-chicha',
    });
  }

  // 2. Generar exactamente 400 eventos demostrativos nacionales (los primeros 10 incorporan los 10 afiches de /media/claude/)
  const rand = seeded(20260400);
  const generated: AforoEvent[] = [];
  let seq = 0;

  // Mapear los 10 destacados a las primeras cuotas de sus departamentos para sumar exactamente 400
  const pendingFeatured = [...FEATURED_SHOWCASE_DEFS];

  for (const quota of TERRITORY_QUOTAS) {
    for (let i = 0; i < quota.count; i++) {
      seq++;
      const code = `AFR-NAC-${String(seq).padStart(3, '0')}`;
      const matchIdx = pendingFeatured.findIndex(
        (f) => f.department === quota.department && (quota.id !== 'lima-prov' || f.city !== 'Lima'),
      );

      if (matchIdx >= 0) {
        const f = pendingFeatured.splice(matchIdx, 1)[0];
        const isFree = f.price === 0;
        const id = `nac-${seq}`;
        const matchedCity = quota.cities.find((c) => c.city === f.city) ?? quota.cities[0];
        META_BY_ID.set(id, {
          department: quota.department,
          territoryUnit: quota.unit,
          province: matchedCity.province,
          district: f.district,
          ubigeo: f.ubigeo,
          isSyntheticDemo: true,
          isFree,
          isLocalTalent: true,
        });
        generated.push({
          id,
          slug: f.slug,
          code,
          title: f.title,
          kicker: f.kicker,
          artist: f.artist,
          genre: f.genre,
          tags: [...f.tags, quota.unit.toLowerCase(), 'demo'],
          city: f.city,
          district: f.district,
          venue: f.venue,
          address: `${f.venue}, ${f.district} (ubicación referencial DEMO)`,
          coordinates: `UBIGEO ${f.ubigeo}`,
          startsAt: futureIso(f.offset, f.hour, 0),
          doors: `Puertas ${String(Math.max(0, f.hour - 1)).padStart(2, '0')}:00 h`,
          ageRule: isFree ? 'Apto para todo público · Pase QR DEMO' : 'Mayores de 18 años · Evento DEMO',
          description: [
            `${f.kicker} Producción demostrativa creada para AFORO Web 1.1 Evolution Lab en ${f.city} (${quota.unit}).`,
            'Todos los artistas, fechas, precios y aforos son ficticios y no representan venta oficial.',
          ],
          lineup: f.artist.split(' · ').map((name, idx) => ({
            name,
            time: `${String((f.hour + idx) % 24).padStart(2, '0')}:00`,
            headliner: idx === 0,
          })),
          tiers: isFree
            ? [
                { id: 'libre-general', name: 'Ingreso Libre · QR', note: 'Control de aforo demostrativo sin costo', price: 0, status: 'available', remaining: 72 },
                { id: 'libre-preferente', name: 'Zona Cultural', note: 'Acceso preferente demostrativo sin costo', price: 0, status: 'few', remaining: 14 },
              ]
            : [
                { id: 'campo-general', name: 'General', note: 'Acceso principal a pista y escenario', price: f.price, status: 'available', remaining: 64 },
                { id: 'preferencial', name: 'Preferencial', note: 'Vista cercana con barra independiente', price: Math.round(f.price * 1.45), status: 'available', remaining: 38 },
                { id: 'vip', name: 'VIP / Palco', note: 'Zona elevada con ingreso ágil DEMO', price: Math.round(f.price * 2.1), status: 'few', remaining: 12 },
              ],
          editorialTag: `${quota.unit.toUpperCase()} · DEMO`,
          acoustic: 'Acústica referencial · Laboratorio AFORO',
          sale: isFree ? 'general' : seq % 4 === 0 ? 'ultimos' : 'preventa',
          saleLabel: isFree ? 'Ingreso libre · DEMO' : seq % 4 === 0 ? 'Últimas DEMO' : 'En venta · DEMO',
          image: { photo: f.art, poster: f.art, alt: `Afiche ilustrado demostrativo de ${f.title}` },
          accent: GENRE_ACCENT[f.genre],
        });
        continue;
      }

      const place = quota.cities[i % quota.cities.length];
      const genre = GENRE_WEIGHTS[rand(GENRE_WEIGHTS.length)];
      const prefList = PREFIXES[genre];
      const title = `${prefList[rand(prefList.length)]} ${SUFFIXES[rand(SUFFIXES.length)]} · ${place.city}`;
      const artist = `${ARTISTS_A[rand(ARTISTS_A.length)]} ${place.district} · Proyecto ${place.city}`;
      const isFree = seq % 5 === 0; // 20 % gratuitos exactos
      const isLocalTalent = seq % 3 === 0;
      const basePrice = isFree ? 0 : 25 + rand(15) * 10;
      const offsetDays = 3 + rand(175);
      const hour = 16 + rand(7);
      const artList = ART_POOL[genre];
      const art = artList[(seq + i) % artList.length];
      const id = `nac-${seq}`;
      const slug = `demo-${quota.id}-${seq}`;

      META_BY_ID.set(id, {
        department: quota.department,
        territoryUnit: quota.unit,
        province: place.province,
        district: place.district,
        ubigeo: place.ubigeo,
        isSyntheticDemo: true,
        isFree,
        isLocalTalent,
      });

      generated.push({
        id,
        slug,
        code,
        title,
        kicker: `Fecha demostrativa de ${genre.replace('-', ' ')} en ${place.city} (${quota.unit}).`,
        artist,
        genre,
        tags: [
          genre,
          place.city.toLowerCase(),
          quota.department.toLowerCase(),
          ...(isFree ? ['gratis', 'ingreso libre'] : []),
          ...(isLocalTalent ? ['talento local'] : []),
        ],
        city: place.city,
        district: place.district,
        venue: place.venue,
        address: `${place.venue}, ${place.district} (referencia DEMO)`,
        coordinates: `UBIGEO ${place.ubigeo}`,
        startsAt: futureIso(offsetDays, hour, 30),
        doors: `Puertas ${String(hour - 1).padStart(2, '0')}:30 h`,
        ageRule: isFree ? 'Apto para todo público · DEMO' : 'Mayores de 18 años · DEMO',
        description: [
          `Encuentro demostrativo en ${place.venue} (${place.district}, ${quota.unit}) diseñado para explorar la cobertura nacional de AFORO Web 1.1.`,
          'Artistas, programación, precios y disponibilidad son sintéticos (DEMO) y no representan venta real.',
        ],
        lineup: [
          { name: `${ARTISTS_A[rand(ARTISTS_A.length)]} ${place.city}`, time: `${hour}:30`, headliner: true },
          { name: `Invitados de ${place.district}`, time: `${Math.min(23, hour + 1)}:45` },
        ],
        tiers: isFree
          ? [{ id: 'ingreso-libre', name: 'Ingreso Libre · QR', note: 'Registro DEMO con control de aforo', price: 0, status: 'available', remaining: 68 }]
          : [
              { id: 'general', name: 'General', note: 'Acceso general DEMO', price: basePrice, status: 'available', remaining: 58 },
              { id: 'vip', name: 'Preferencial', note: 'Zona preferencial DEMO', price: basePrice + 45, status: i % 4 === 0 ? 'few' : 'available', remaining: i % 4 === 0 ? 11 : 42 },
            ],
        editorialTag: `${quota.unit.toUpperCase()} · DEMO`,
        acoustic: 'Configuración referencial DEMO',
        sale: isFree ? 'general' : i % 5 === 0 ? 'ultimos' : 'general',
        saleLabel: isFree ? 'Ingreso libre · DEMO' : i % 5 === 0 ? 'Últimas DEMO' : 'En venta · DEMO',
        image: { photo: art, poster: art, alt: `Afiche ilustrado demostrativo de ${title}` },
        accent: GENRE_ACCENT[genre],
      });
    }
  }

  cachedCatalog = [...EVENTS, ...generated];
  return cachedCatalog;
}

export function getFeaturedCarouselEvents(all: AforoEvent[]): AforoEvent[] {
  const slugs = new Set(FEATURED_SHOWCASE_DEFS.map((f) => f.slug));
  const picked = FEATURED_SHOWCASE_DEFS.map((f) => all.find((e) => e.slug === f.slug)).filter(
    (e): e is AforoEvent => Boolean(e),
  );
  if (picked.length >= 8) return picked;
  return [...picked, ...all.filter((e) => !slugs.has(e.slug)).slice(0, 10 - picked.length)];
}

// 10 conciertos panorámicos para el Hero cinematográfico 1.2 (fotografía panorámica verificada, sin duplicar la selección del CircularCarousel)
const HERO_SHOWCASE_SLUGS: readonly string[] = [
  'the-1975-aforo-sessions',
  'rufus-du-sol-after-dark',
  'bad-bunny-urban-night',
  'martin-garrix-electronic-night',
  'mon-laferte-noche-de-autor',
  'feid-ferxxo-session',
  'cigarettes-after-sex',
  'eva-ayllon-raices-del-peru',
  'daniela-darcourt-salsa-night',
  'corazon-serrano-en-vivo',
];

export function getHeroShowcaseEvents(all: AforoEvent[]): AforoEvent[] {
  const picked = HERO_SHOWCASE_SLUGS.map((slug) => all.find((e) => e.slug === slug)).filter(
    (e): e is AforoEvent => Boolean(e),
  );
  if (picked.length >= 10) return picked.slice(0, 10);
  const used = new Set(picked.map((e) => e.slug));
  const extra = all.filter((e) => !used.has(e.slug) && Boolean(e.image.photography?.src)).slice(0, 10 - picked.length);
  return [...picked, ...extra];
}

export function getHeroShowcaseSlugs(): Set<string> {
  return new Set(HERO_SHOWCASE_SLUGS);
}

/**
 * Selección editorial DEMO para «En tendencia cerca de ti» (máximo 10 eventos).
 * - Nunca duplica eventos para rellenar cuando hay menos de 10 elegibles.
 * - Evita solaparse con los 10 conciertos del Hero.
 * - Prioriza diversidad visual de afiches (primero piezas distintas antes de repetir).
 */
export function getTrendingEvents(
  all: AforoEvent[],
  scope: 'local' | 'national',
  location: string,
): AforoEvent[] {
  const heroSlugs = getHeroShowcaseSlugs();
  const nonHero = all.filter((ev) => !heroSlugs.has(ev.slug));

  const dedupeAndDiversify = (pool: AforoEvent[], limit = 10): AforoEvent[] => {
    const uniqueById: AforoEvent[] = [];
    const seenIds = new Set<string>();
    for (const ev of pool) {
      if (seenIds.has(ev.id)) continue;
      seenIds.add(ev.id);
      uniqueById.push(ev);
    }

    const picked: AforoEvent[] = [];
    const seenArt = new Set<string>();
    const remainder: AforoEvent[] = [];

    for (const ev of uniqueById) {
      const artKey = ev.image.photography?.portrait ?? ev.image.photo;
      if (!seenArt.has(artKey)) {
        seenArt.add(artKey);
        picked.push(ev);
      } else {
        remainder.push(ev);
      }
      if (picked.length === limit) return picked;
    }

    for (const ev of remainder) {
      picked.push(ev);
      if (picked.length === limit) break;
    }
    return picked;
  };

  if (scope === 'national' || !location) {
    return dedupeAndDiversify(
      getFeaturedCarouselEvents(all).filter((ev) => !heroSlugs.has(ev.slug)),
      10,
    );
  }

  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const target = norm(location);

  const localPool = nonHero.filter((ev) => {
    const meta = eventMeta(ev.id);
    return (
      norm(ev.city) === target ||
      norm(meta?.territoryUnit ?? '') === target ||
      norm(meta?.department ?? '') === target
    );
  });

  // Priorizar eventos emblemáticos de esa ubicación si existen, luego diversificar afiches sin duplicar eventos
  const featuredSlugs = new Set(FEATURED_SHOWCASE_DEFS.map((f) => f.slug));
  const prioritized = [
    ...localPool.filter((e) => featuredSlugs.has(e.slug)),
    ...localPool.filter((e) => !featuredSlugs.has(e.slug)),
  ];

  return dedupeAndDiversify(prioritized, 10);
}

export function getEventsForTerritoryUnit(all: AforoEvent[], unit: string): AforoEvent[] {
  if (!unit) return all;
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const target = norm(unit);
  return all.filter((ev) => {
    const meta = eventMeta(ev.id);
    return (
      norm(meta?.territoryUnit ?? '') === target ||
      (target === 'lima metropolitana' && norm(ev.city) === 'lima')
    );
  });
}

export interface CatalogCitySummary {
  city: string;
  province: string;
  district: string;
  territoryUnit: string;
  department: string;
  ubigeo: string;
  macro: string;
  count: number;
}

/** Inventario real y completo de todas las ciudades presentes en el catálogo DEMO de 420 eventos (sin duplicados ni defaults de Lima). */
export function getAllCatalogCities(all: AforoEvent[]): CatalogCitySummary[] {
  const byCity = new Map<string, CatalogCitySummary>();
  for (const ev of all) {
    const meta = eventMeta(ev.id);
    if (!meta) continue;
    const quota = TERRITORY_QUOTAS.find((q) => q.unit === meta.territoryUnit);
    const key = `${ev.city}::${meta.territoryUnit}`;
    const prev = byCity.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      byCity.set(key, {
        city: ev.city,
        province: meta.province,
        district: meta.district,
        territoryUnit: meta.territoryUnit,
        department: meta.department,
        ubigeo: meta.ubigeo,
        macro: quota?.macro ?? 'Perú',
        count: 1,
      });
    }
  }
  return [...byCity.values()].sort((a, b) => b.count - a.count || a.city.localeCompare(b.city, 'es'));
}

export function getCitiesForTerritoryUnit(all: AforoEvent[], unit: string): CatalogCitySummary[] {
  return getAllCatalogCities(all).filter((c) => c.territoryUnit === unit);
}

export interface TerritoryUnitSummary {
  id: string;
  ubigeo: string;
  unit: string;
  department: string;
  macro: string;
  count: number;
  cities: CatalogCitySummary[];
  provinces: string[];
}

/** Resumen de las 26 unidades comerciales internas de AFORO (24 departamentos + Callao, con Lima Metropolitana y Lima Provincias diferenciados). */
export function getTerritoryUnitSummaries(all: AforoEvent[]): TerritoryUnitSummary[] {
  const allCities = getAllCatalogCities(all);
  return TERRITORY_QUOTAS.map((q) => {
    const unitEvents = getEventsForTerritoryUnit(all, q.unit);
    const cities = allCities.filter((c) => c.territoryUnit === q.unit);
    const provinces = [...new Set(q.cities.map((c) => c.province))];
    return {
      id: q.id,
      ubigeo: q.ubigeo,
      unit: q.unit,
      department: q.department,
      macro: q.macro,
      count: unitEvents.length,
      cities,
      provinces,
    };
  });
}

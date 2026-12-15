// Datos DEMO de la experiencia Claude. Eventos, artistas y fechas son ficticios; sin venta oficial.
// Las obras de /media/claude/ son ilustraciones generadas para el laboratorio (ver public/creditos.html).
export type Identity = 'electro' | 'indie' | 'raiz' | 'underground' | 'jazz' | 'urbano';

export interface ShowcaseEvent {
  id: string;
  code: string;
  title: string;
  line: string;
  identity: Identity;
  identityLabel: string;
  genre: string;
  city: string;
  department: string;
  ubigeo: string;
  venue: string;
  offset: number; // días relativos desde hoy (siempre futuro)
  time: string;
  price: number; // PEN, 0 = ingreso libre
  capacity: number;
  art: string;
  fallback: string;
  accent: string;
  accentInk: string;
  deep: string;
  lat: number;
  mapX: number; // % sobre ilustración topográfica peru-topography.jpg
  mapY: number;
  bpm: number; // frecuencia visual simulada
  performers: { name: string; set: string; role: string }[];
  story: string;
  manifesto: string;
  ticketSeal: string;
}

const a = (slug: string) => `/media/claude/${slug}.jpg`;

export const showcase: ShowcaseEvent[] = [
  {
    id: 'selva-electrica',
    code: 'AFR-CL-01',
    title: 'Selva Eléctrica',
    line: 'Rave flotante sobre el río negro',
    identity: 'electro',
    identityLabel: 'Electrónica · Frecuencia & Luz',
    genre: 'Electrónica',
    city: 'Iquitos',
    department: 'Loreto',
    ubigeo: '160101',
    venue: 'Muelle Umbral',
    offset: 9,
    time: '22:00',
    price: 120,
    capacity: 900,
    art: a('selva-electrica'),
    fallback: '/media/signal-1280.webp',
    accent: '#7dff6a',
    accentInk: '#051408',
    deep: '#06140f',
    lat: -3.75,
    mapX: 60,
    mapY: 20,
    bpm: 128,
    performers: [
      { name: 'Kaapi Sound System', set: '00:30', role: 'Live Modular' },
      { name: 'Nauta Pulse', set: '23:00', role: 'Organic Techno' },
      { name: 'Río Negro b2b Lianas', set: '02:30', role: 'Closing Ritual' },
    ],
    story: 'Una balsa de madera, un espejo de agua amazónica y haces láser rasgando la neblina tropical. Doce horas de electrónica orgánica diseñada para escucharse con el cuerpo entero.',
    manifesto: 'LUZ · FRECUENCIA · RÍO VIVO',
    ticketSeal: 'PASE FLUVIAL · DEMO',
  },
  {
    id: 'costa-riot',
    code: 'AFR-CL-02',
    title: 'Costa Riot',
    line: 'Distorsión con disciplina en el sótano',
    identity: 'underground',
    identityLabel: 'Underground · Ruido & Collage',
    genre: 'Rock',
    city: 'Lima',
    department: 'Lima',
    ubigeo: '150104',
    venue: 'Sótano 1501 · Barranco',
    offset: 5,
    time: '21:00',
    price: 35,
    capacity: 420,
    art: a('costa-riot'),
    fallback: '/media/culture-1280.webp',
    accent: '#ff3d8b',
    accentInk: '#0b0507',
    deep: '#14050c',
    lat: -12.14,
    mapX: 40,
    mapY: 57,
    bpm: 152,
    performers: [
      { name: 'Fotocopia', set: '23:15', role: 'Post-Punk' },
      { name: 'Las Ruinas', set: '22:00', role: 'Noise Garage' },
      { name: 'Malecón Hostil', set: '21:15', role: 'Apertura' },
    ],
    story: 'Paredes que sudan, afiches fotocopiados pegados con cinta industrial y tres bandas ficticias tocando a volumen de sótano sin barreras entre escenario y pista.',
    manifesto: 'ENERGÍA CRUDA · CAOS CONTROLADO',
    ticketSeal: 'ACCESO SÓTANO · DEMO',
  },
  {
    id: 'ritual-sillar',
    code: 'AFR-CL-03',
    title: 'Ritual de Sillar',
    line: 'Canciones íntimas bajo arcos de piedra blanca',
    identity: 'indie',
    identityLabel: 'Indie · Editorial Analógico',
    genre: 'Indie',
    city: 'Arequipa',
    department: 'Arequipa',
    ubigeo: '040101',
    venue: 'Claustro del Eco',
    offset: 16,
    time: '19:30',
    price: 65,
    capacity: 600,
    art: a('ritual-sillar'),
    fallback: '/media/indie-1280.webp',
    accent: '#f1e6cf',
    accentInk: '#10141f',
    deep: '#0c1322',
    lat: -16.4,
    mapX: 55,
    mapY: 80,
    bpm: 96,
    performers: [
      { name: 'Las Horas Blancas', set: '21:30', role: 'Set Principal' },
      { name: 'Misti Ortega', set: '20:20', role: 'Acústico' },
      { name: 'Cuarto Menguante', set: '19:40', role: 'Sesión Inicial' },
    ],
    story: 'Guitarras en penumbra, sillar volcánico que devuelve cada reverberación natural y un público reunido a dos metros de la voz en una noche sin artificios.',
    manifesto: 'SILENCIO · PIEDRA · REVERBERACIÓN',
    ticketSeal: 'EDICIÓN CLAUSTRO · DEMO',
  },
  {
    id: 'huamanga-carnaval',
    code: 'AFR-CL-04',
    title: 'Huamanga Viva',
    line: 'Carnaval, charango y memoria en comparsa',
    identity: 'raiz',
    identityLabel: 'Raíz Peruana · Color & Territorio',
    genre: 'Cultural',
    city: 'Ayacucho',
    department: 'Ayacucho',
    ubigeo: '050101',
    venue: 'Plaza de los Arcos',
    offset: 23,
    time: '15:00',
    price: 0,
    capacity: 2400,
    art: a('huamanga-carnaval'),
    fallback: '/media/local-1280.webp',
    accent: '#ffcf2e',
    accentInk: '#1c050a',
    deep: '#240710',
    lat: -13.16,
    mapX: 50,
    mapY: 66,
    bpm: 118,
    performers: [
      { name: 'Comparsa Qori Tika', set: '18:00', role: 'Pasacalle Mayor' },
      { name: 'Charangos del Barrio', set: '16:30', role: 'Ensamble' },
      { name: 'Banda Wari', set: '15:20', role: 'Apertura Popular' },
    ],
    story: 'Una tarde abierta para celebrar la cultura viva de Ayacucho: monteras bordadas, cintas suspendidas al viento, charangos afinados y pase digital gratuito con control de aforo.',
    manifesto: 'PATRIMONIO VIVO · INGRESO LIBRE',
    ticketSeal: 'PASE CULTURAL LIBRE · DEMO',
  },
  {
    id: 'altiplano-sub',
    code: 'AFR-CL-05',
    title: 'Altiplano Sub',
    line: 'Frecuencias graves frente al Titicaca',
    identity: 'electro',
    identityLabel: 'Electrónica · Alba Altiplánica',
    genre: 'Electrónica',
    city: 'Puno',
    department: 'Puno',
    ubigeo: '210101',
    venue: 'Explanada Totora',
    offset: 31,
    time: '05:30',
    price: 90,
    capacity: 1200,
    art: a('altiplano-sub'),
    fallback: '/media/signal-1280.webp',
    accent: '#6ceeff',
    accentInk: '#08121c',
    deep: '#110c24',
    lat: -15.84,
    mapX: 67,
    mapY: 79,
    bpm: 122,
    performers: [
      { name: 'Uros Modular', set: '06:45', role: 'Sunrise Live' },
      { name: 'Siku Delay', set: '05:45', role: 'Andean Ambient' },
      { name: 'Wiñay Bass', set: '08:15', role: 'Dub Set' },
    ],
    story: 'A 3 812 metros de altura, el amanecer se vuelve escenario: sikus procesados en tiempo real, bajos profundos y totoras reflejando el cielo violeta del altiplano.',
    manifesto: '3 812 M · ONDA · HORIZONTE',
    ticketSeal: 'SESIÓN ALBA · DEMO',
  },
  {
    id: 'cumbia-cosmica',
    code: 'AFR-CL-06',
    title: 'Cumbia Cósmica',
    line: 'Psicodelia tropical en órbita fluorescente',
    identity: 'raiz',
    identityLabel: 'Chicha Psicodélica · Neón Popular',
    genre: 'Fusión',
    city: 'Lima',
    department: 'Lima',
    ubigeo: '150101',
    venue: 'Coliseo Arcoíris · Cercado',
    offset: 12,
    time: '20:00',
    price: 55,
    capacity: 3200,
    art: a('cumbia-cosmica'),
    fallback: '/media/pulse-1280.webp',
    accent: '#ff7a1a',
    accentInk: '#140624',
    deep: '#18072b',
    lat: -12.05,
    mapX: 39,
    mapY: 54,
    bpm: 108,
    performers: [
      { name: 'Los Planetas del Rímac', set: '22:45', role: 'Orquesta Central' },
      { name: 'Orquesta Sol Fluor', set: '21:20', role: 'Cumbia Amazónica' },
      { name: 'Chicha Satélite', set: '20:15', role: 'Guitarra Wah-Wah' },
    ],
    story: 'Guitarras eléctricas que dibujan ríos de color, percusión sin tregua y el espíritu gráfico de los carteles chicha peruanos proyectado en un coliseo de neón.',
    manifesto: 'PSICODELIA POPULAR · PISTA EN ÓRBITA',
    ticketSeal: 'ORBITA CHICHA · DEMO',
  },
  {
    id: 'jazz-malecon',
    code: 'AFR-CL-07',
    title: 'Jazz de Malecón',
    line: 'Saxofón, niebla marina y acantilado',
    identity: 'jazz',
    identityLabel: 'Jazz · Programa de Sala Editorial',
    genre: 'Jazz',
    city: 'Lima',
    department: 'Lima',
    ubigeo: '150122',
    venue: 'Salón Neblina · Miraflores',
    offset: 19,
    time: '21:30',
    price: 80,
    capacity: 280,
    art: a('jazz-malecon'),
    fallback: '/media/club-1280.webp',
    accent: '#d89b48',
    accentInk: '#14110c',
    deep: '#07171a',
    lat: -12.12,
    mapX: 38,
    mapY: 59,
    bpm: 84,
    performers: [
      { name: 'Trío Garúa', set: '23:00', role: 'Cuarteto Nocturno' },
      { name: 'Elena Paredes', set: '22:00', role: 'Saxo Tenor' },
      { name: 'Big Band del Faro', set: '21:30', role: 'Obertura' },
    ],
    story: 'Luz ámbar sobre madera oscura, el murmullo del Pacífico detrás del ventanal y una sesión de improvisación pensada para la escucha atenta.',
    manifesto: 'IMPROVISACIÓN · MADERA · PACÍFICO',
    ticketSeal: 'MESA DE SALA · DEMO',
  },
  {
    id: 'barrio-cromado',
    code: 'AFR-CL-08',
    title: 'Barrio Cromado',
    line: 'Rimas en metal líquido y pulso portuario',
    identity: 'urbano',
    identityLabel: 'Urbano · Cromo & Calle',
    genre: 'Urbano',
    city: 'Callao',
    department: 'Callao',
    ubigeo: '070101',
    venue: 'Patio Monumental',
    offset: 27,
    time: '20:30',
    price: 45,
    capacity: 1500,
    art: a('barrio-cromado'),
    fallback: '/media/club-1280.webp',
    accent: '#c9a3ff',
    accentInk: '#0e0716',
    deep: '#11081c',
    lat: -12.06,
    mapX: 36,
    mapY: 55,
    bpm: 136,
    performers: [
      { name: 'MC Bellavista', set: '23:00', role: 'Headliner' },
      { name: 'La Punta Crew', set: '21:45', role: 'Freestyle & Beats' },
      { name: 'Ventanilla Flow', set: '20:45', role: 'Cypher' },
    ],
    story: 'Asfalto mojado, reflejos púrpura y dorado en el puerto del Callao. Una noche de hip-hop, tornamesismo y lírica portuaria en clave monumental.',
    manifesto: 'PUERTO · CROMO · RITMO',
    ticketSeal: 'CREW PASS · DEMO',
  },
  {
    id: 'viento-wititi',
    code: 'AFR-CL-09',
    title: 'Viento Wititi',
    line: 'Fusión electroacústica sobre el cañón',
    identity: 'raiz',
    identityLabel: 'Fusión Andina · Cañón & Textil',
    genre: 'Fusión',
    city: 'Chivay',
    department: 'Arequipa',
    ubigeo: '040501',
    venue: 'Mirador del Cóndor · Colca',
    offset: 44,
    time: '16:30',
    price: 70,
    capacity: 1100,
    art: a('viento-wititi'),
    fallback: '/media/local-1280.webp',
    accent: '#ff5538',
    accentInk: '#170704',
    deep: '#1f0b06',
    lat: -15.64,
    mapX: 59,
    mapY: 75,
    bpm: 104,
    performers: [
      { name: 'Ensamble Colca', set: '18:30', role: 'Fusión Viva' },
      { name: 'Kuntur Electroacústico', set: '17:20', role: 'Vientos & Synth' },
      { name: 'Bordados Sonoros', set: '16:35', role: 'Ensamble Local' },
    ],
    story: 'Cuando cae la hora dorada sobre el valle del Colca, las cintas bordadas y las quenas dialogan con capas electrónicas frente a la inmensidad del cañón.',
    manifesto: 'HORA DORADA · VIENTO · CAÑÓN',
    ticketSeal: 'MIRADOR PASS · DEMO',
  },
  {
    id: 'eco-huanchaco',
    code: 'AFR-CL-10',
    title: 'Eco Huanchaco',
    line: 'Indie de atardecer entre caballitos de totora',
    identity: 'indie',
    identityLabel: 'Indie Costero · Película 35mm',
    genre: 'Indie',
    city: 'Trujillo',
    department: 'La Libertad',
    ubigeo: '130104',
    venue: 'Playa de las Totoras · Huanchaco',
    offset: 37,
    time: '17:45',
    price: 50,
    capacity: 1400,
    art: a('eco-huanchaco'),
    fallback: '/media/indie-1280.webp',
    accent: '#ffb38a',
    accentInk: '#1a0e1f',
    deep: '#1c1026',
    lat: -8.08,
    mapX: 29,
    mapY: 35,
    bpm: 102,
    performers: [
      { name: 'Caballitos', set: '20:15', role: 'Dream Pop' },
      { name: 'Marea Lila', set: '19:00', role: 'Surf Indie' },
      { name: 'Los Domingos', set: '18:00', role: 'Atardecer' },
    ],
    story: 'Arena tibia, siluetas de totora frente al Pacífico norte y melodías luminosas pensadas para acompañar la caída del sol sobre la costa liberteña.',
    manifesto: 'COSTA NORTE · TOTORA · ATARDECER',
    ticketSeal: 'ATARDER PASS · DEMO',
  },
];

export interface ReliefNode {
  id: string;
  department: string;
  city: string;
  ubigeo: string;
  tag: string;
  x: number;
  y: number;
  showcaseId?: string;
}

export const reliefNodes: ReliefNode[] = [
  { id: 'piura', department: 'Piura', city: 'Piura', ubigeo: '200101', tag: 'Costa Norte · Cumbia & Playas', x: 22, y: 20 },
  { id: 'iquitos', department: 'Loreto', city: 'Iquitos', ubigeo: '160101', tag: 'Amazonía · Electrónica & San Juan', x: 64, y: 18, showcaseId: 'selva-electrica' },
  { id: 'trujillo', department: 'La Libertad', city: 'Trujillo', ubigeo: '130101', tag: 'Costa Norte · Indie & Marinera', x: 27, y: 36, showcaseId: 'eco-huanchaco' },
  { id: 'tarapoto', department: 'San Martín', city: 'Tarapoto', ubigeo: '220901', tag: 'Selva Alta · Ritmo Tropical', x: 48, y: 29 },
  { id: 'huancayo', department: 'Junín', city: 'Huancayo', ubigeo: '120101', tag: 'Sierra Centro · Huaylarsh & Rock', x: 52, y: 47 },
  { id: 'callao', department: 'Callao', city: 'Callao', ubigeo: '070101', tag: 'Puerto · Urbano & Salsa', x: 29, y: 53, showcaseId: 'barrio-cromado' },
  { id: 'lima', department: 'Lima', city: 'Lima', ubigeo: '150101', tag: 'Metrópoli · 43 Distritos', x: 40, y: 58, showcaseId: 'costa-riot' },
  { id: 'ayacucho', department: 'Ayacucho', city: 'Ayacucho', ubigeo: '050101', tag: 'Sierra Sur · Carnaval & Charango', x: 46, y: 69, showcaseId: 'huamanga-carnaval' },
  { id: 'cusco', department: 'Cusco', city: 'Cusco', ubigeo: '080101', tag: 'Capital Cultural · Festivales', x: 64, y: 63 },
  { id: 'arequipa', department: 'Arequipa', city: 'Arequipa', ubigeo: '040101', tag: 'Sillar & Colca · Indie & Fusión', x: 54, y: 80, showcaseId: 'ritual-sillar' },
  { id: 'puno', department: 'Puno', city: 'Puno', ubigeo: '210101', tag: 'Titicaca · Folklore & Sub-Bass', x: 73, y: 78, showcaseId: 'altiplano-sub' },
];

export const views = [
  { id: 'cartelera', num: '01', label: 'Cartelera', hint: 'Afiches 3D en cilindro', preset: 'cylinder' },
  { id: 'orbita', num: '02', label: 'Órbita', hint: 'Escenas en anillo orbital', preset: 'orbit' },
  { id: 'agenda', num: '03', label: 'Agenda', hint: 'Rueda vertical por fecha', preset: 'wheel' },
  { id: 'territorio', num: '04', label: 'Territorio', hint: 'Panorama norte a sur', preset: 'panorama' },
] as const;

export type ViewId = (typeof views)[number]['id'];

export function ordered(view: ViewId): ShowcaseEvent[] {
  if (view === 'agenda') return [...showcase].sort((x, y) => x.offset - y.offset);
  if (view === 'territorio') return [...showcase].sort((x, y) => y.lat - x.lat);
  if (view === 'orbita') return [...showcase].sort((x, y) => x.identity.localeCompare(y.identity));
  return showcase;
}

export function eventDate(offset: number, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return {
    iso: d.toISOString().slice(0, 10),
    day: d.getDate().toString().padStart(2, '0'),
    month: new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(d).replace('.', '').toUpperCase(),
    full: new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'long' }).format(d),
  };
}

export const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

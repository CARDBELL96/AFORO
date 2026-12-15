// Fixture histórico Sprint 01: conserva los escenarios originales de filtros y carrito.
// No es el catálogo de producción F2; este dispone de pruebas independientes.
// DATOS DE DEMOSTRACIÓN. Todos los artistas, recintos, precios y fechas son ficticios.
// Modelo unificado de AFORO Fusion: combina la ficha emocional de Aforo (Claude: slug, acento,
// kicker, line-up con horarios) con la ficha técnica de tf (Gemini: código, coordenadas, sectores
// con disponibilidad, estado de venta y perfil acústico).
// Cuando exista backend, solo hay que sustituir `src/data/repository.ts`.

export type GenreId = 'rock-indie' | 'cumbia-chicha' | 'electronica' | 'urbana' | 'festivales' | 'cultura' | 'fiestas';

export type Accent = 'orange' | 'lime' | 'magenta' | 'blue' | 'amber' | 'teal' | 'cyan' | 'cream';

/** Estado comercial del evento (etiqueta superior de las tarjetas editoriales). */
export type SaleStatus = 'general' | 'preventa' | 'ultimos' | 'agotado';

export interface Genre {
  id: GenreId;
  label: string;
  blurb: string;
}

export interface TicketTier {
  id: string;
  name: string;
  note: string;
  price: number; // soles (PEN)
  /** `few` = últimas entradas (sigue a la venta). */
  status: 'available' | 'few' | 'sold_out';
  /** Porcentaje referencial de aforo libre en el sector (0–100). */
  remaining: number;
}

export interface LineupItem {
  name: string;
  time?: string;
  headliner?: boolean;
}

export interface EventImage {
  /** Fotografía real (remota). */
  photo: string;
  /** Póster ilustrado local: respaldo sin conexión. */
  poster: string;
  alt: string;
  position?: string;
}

export interface AforoEvent {
  id: string;
  slug: string;
  code: string;
  title: string;
  kicker: string;
  /** Línea de artistas (se muestra en coral, voz «dato»). */
  artist: string;
  genre: GenreId;
  tags: string[];
  city: string;
  district: string;
  venue: string;
  address: string;
  coordinates: string;
  startsAt: string; // ISO con offset de Lima (-05:00)
  endsAt?: string;
  doors: string;
  ageRule: string;
  description: string[];
  lineup: LineupItem[];
  tiers: TicketTier[];
  editorialTag: string;
  acoustic: string;
  sale: SaleStatus;
  saleLabel: string;
  image: EventImage;
  accent: Accent;
  featured?: boolean;
}

export const GENRES: Genre[] = [
  { id: 'rock-indie', label: 'Rock & Indie', blurb: 'Guitarras, sótanos y voces rotas.' },
  { id: 'cumbia-chicha', label: 'Cumbia & Chicha', blurb: 'Órgano psicodélico, baile y barrio.' },
  { id: 'electronica', label: 'Electrónica', blurb: 'Bajo profundo, luz y altura.' },
  { id: 'urbana', label: 'Urbana', blurb: 'Barras crudas, 808 y cypher en vivo.' },
  { id: 'festivales', label: 'Festivales', blurb: 'Varios escenarios, un solo latido.' },
  { id: 'cultura', label: 'Carnaval & Cultura', blurb: 'Tradición viva, formas nuevas.' },
  { id: 'fiestas', label: 'Fiestas & Tropical', blurb: 'Salsa, playa y madrugada.' },
];

const u = (id: string, w = 1400) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
const P = {
  crowdWarm: 'photo-1540039155733-5bb30b53aa14',
  guitarBacklit: 'photo-1516450360452-9312f5e86fc7',
  stageTropical: 'photo-1501386761578-eac5c94b800a',
  urbanMic: 'photo-1493225457124-a3eb161ffa5f',
  festivalLasers: 'photo-1459749411175-04bf5292ceea',
  lightInstall: 'photo-1514525253161-7a46d19cd819',
  bigStage: 'photo-1470229722913-7c0e2dbbafd3',
  nightSession: 'photo-1511671782779-c97d3d27a1d4',
  visuals: 'photo-1506157786151-b8491531f063',
  sunsetFest: 'photo-1533174072545-7a4b6ad7a6c3',
  intimate: 'photo-1518609878373-06d740f60d8b',
  confetti: 'photo-1492684223066-81342ee5ff30',
  redCrowd: 'photo-1429962714451-bb934ecdc4ec',
  djBooth: 'photo-1516280440614-37939bbacd81',
  orchestra: 'photo-1465847899084-d164df4dedc6',
};
export const PHOTO = P;
export const unsplash = u;

export const EVENTS: AforoEvent[] = [
  {
    id: 'ev-001',
    slug: 'pulso-festival',
    code: 'AFR-2026-LIM-05',
    title: 'Pulso Festival',
    kicker: 'Tres noches. Un solo latido.',
    artist: 'Hembra Solar · Orquesta Pulso · DJ Quilla',
    genre: 'festivales',
    tags: ['Rock', 'Cumbia', 'Electrónica', 'Tres días'],
    city: 'Lima',
    district: 'Costa Verde',
    venue: 'Explanada del Pulso',
    address: 'Costa Verde, Lima',
    coordinates: '12°07′40″S 77°02′30″W',
    startsAt: '2026-12-12T17:00:00-05:00',
    endsAt: '2026-12-14T23:30:00-05:00',
    doors: 'Puertas 16:00',
    ageRule: 'Todo público. Menores de 12 con adulto.',
    description: [
      'Tres noches frente al mar con dos escenarios que nunca se apagan a la vez. Del rock que abre la tarde a la electrónica que cierra el horizonte, el festival está pensado para recorrerse caminando.',
      'Cada noche tiene su propio carácter: la primera es guitarra, la segunda es baile y la tercera es amanecer. Puedes entrar por un día o quedarte los tres.',
    ],
    lineup: [
      { name: 'Hembra Solar', time: 'Vie · 22:30', headliner: true },
      { name: 'Orquesta Pulso', time: 'Sáb · 22:00', headliner: true },
      { name: 'DJ Quilla', time: 'Dom · 21:30', headliner: true },
      { name: 'Atajo Eléctrico', time: 'Vie · 20:30' },
      { name: 'Los Cuatro Vientos', time: 'Sáb · 20:00' },
      { name: 'Sol de Invierno', time: 'Dom · 19:00' },
    ],
    tiers: [
      { id: 'dia', name: 'Entrada 1 día', note: 'Válida para el día que elijas al ingresar', price: 149, status: 'available', remaining: 46 },
      { id: 'pase3', name: 'Pase 3 días', note: 'Acceso a las tres noches', price: 359, status: 'few', remaining: 14 },
      { id: 'vip', name: 'VIP 3 días', note: 'Zona elevada y barra propia', price: 690, status: 'sold_out', remaining: 0 },
    ],
    editorialTag: 'FESTIVAL · 2 ESCENARIOS · 3 NOCHES',
    acoustic: 'Doble escenario frente al mar con torres de retardo y control de viento',
    sale: 'preventa',
    saleLabel: 'PREVENTA ETAPA 2',
    image: { photo: u(P.bigStage), poster: '/img/events/pulso-festival.webp', alt: 'Escenario de gran formato con haces de luz sobre una multitud', position: '50% 40%' },
    accent: 'orange',
  },
  {
    id: 'evt-pacifico-nocturno',
    slug: 'pulso-pacifico',
    code: 'AFR-2026-LIM-01',
    title: 'Pulso Pacífico: Sesión de Medianoche',
    kicker: 'Cajón procesado, sintetizadores y cuerdas al límite.',
    artist: 'Colectivo Marejada + Orquesta Abismo',
    genre: 'electronica',
    tags: ['Afroperuano', 'Sintetizadores', 'Sonido 360°'],
    city: 'Lima',
    district: 'Barranco',
    venue: 'Barranco Arena',
    address: 'Barranco, Lima',
    coordinates: '12°08′50″S 77°01′18″W',
    startsAt: '2026-11-14T21:00:00-05:00',
    doors: 'Puertas 19:30',
    ageRule: 'Mayores de 18 con documento de identidad.',
    description: [
      'Un encuentro de cuatro horas donde la percusión afroperuana procesada en vivo colisiona con sintetizadores analógicos y cuerdas amplificadas.',
      'Diseño lumínico inmersivo a cargo de Estudio Vértice. La pista central se abre a medianoche.',
    ],
    lineup: [
      { name: 'Colectivo Marejada', time: '23:30', headliner: true },
      { name: 'Orquesta Abismo', time: '22:15', headliner: true },
      { name: 'Valeria Solís (Live Set)', time: '21:15' },
      { name: 'DJ Kuntur', time: '01:00' },
    ],
    tiers: [
      { id: 'pista', name: 'Pista Pulso (frente a escenario)', note: 'Acceso a foso inmersivo y barra rápida lateral', price: 145, status: 'few', remaining: 12 },
      { id: 'campo', name: 'Campo General Arena', note: 'De pie, con visión completa al diseño lumínico', price: 85, status: 'available', remaining: 24 },
      { id: 'mezzanine', name: 'Mezzanine Panorámico', note: 'Galería superior con vista elevada', price: 180, status: 'sold_out', remaining: 0 },
    ],
    editorialTag: 'EDICIÓN ESPECIAL · SONIDO 360°',
    acoustic: 'Line array L-Acoustics + subgraves cardioides en pista central',
    sale: 'ultimos',
    saleLabel: 'ÚLTIMO LOTE ACTIVO',
    image: { photo: u(P.crowdWarm), poster: '/img/events/pulso-festival.webp', alt: 'Escenario con luces naranjas intensas y público con los brazos en alto', position: '50% 45%' },
    accent: 'orange',
    featured: true,
  },
  {
    id: 'ev-002',
    slug: 'cumbia-cosmica',
    code: 'AFR-2026-LIM-06',
    title: 'Cumbia Cósmica',
    kicker: 'Órgano psicodélico y baile hasta el amanecer.',
    artist: 'Órgano Solar + La Quena Eléctrica',
    genre: 'cumbia-chicha',
    tags: ['Cumbia', 'Psicodelia', 'Baile'],
    city: 'Lima',
    district: 'Cercado de Lima',
    venue: 'Teatro Aurora',
    address: 'Jirón de la Unión, Lima',
    coordinates: '12°02′50″S 77°01′55″W',
    startsAt: '2026-11-21T21:00:00-05:00',
    doors: 'Puertas 20:00',
    ageRule: 'Mayores de 16. Menores con adulto.',
    description: [
      'Una noche dedicada a la cumbia que mira hacia las estrellas: guitarras con reverb, órgano en loop y una sección de vientos que no se rinde.',
      'La pista se abre después de la medianoche. Trae calzado cómodo.',
    ],
    lineup: [
      { name: 'Órgano Solar', time: '23:00', headliner: true },
      { name: 'La Quena Eléctrica', time: '21:45' },
      { name: 'DJ Tunante', time: '00:45' },
    ],
    tiers: [
      { id: 'gral', name: 'General', note: 'Zona de pie frente al escenario', price: 70, status: 'available', remaining: 52 },
      { id: 'platea', name: 'Platea', note: 'Asiento numerado', price: 110, status: 'few', remaining: 18 },
    ],
    editorialTag: 'TEATRO HISTÓRICO · PISTA ABIERTA',
    acoustic: 'Sala a la italiana con refuerzo estéreo y pista habilitada en platea baja',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.redCrowd), poster: '/img/events/cumbia-cosmica.webp', alt: 'Multitud bailando bajo luces rojas y magenta', position: '50% 35%' },
    accent: 'magenta',
  },
  {
    id: 'evt-selva-iman',
    slug: 'la-noche-del-rio-electrico',
    code: 'AFR-2026-LIM-02',
    title: 'La Noche del Río Eléctrico',
    kicker: 'Tres generaciones de guitarra amazónica.',
    artist: 'Los Mirlos del Futuro & Combo Huallaga',
    genre: 'cumbia-chicha',
    tags: ['Cumbia amazónica', 'Farfisa', 'Aire libre'],
    city: 'Lima',
    district: 'Cercado de Lima',
    venue: 'Anfiteatro del Parque de la Exposición',
    address: 'Parque de la Exposición, Lima',
    coordinates: '12°03′43″S 77°02′12″W',
    startsAt: '2026-11-21T20:00:00-05:00',
    doors: 'Puertas 18:30',
    ageRule: 'Mayores de 14 (menores acompañados por un adulto).',
    description: [
      'Tres generaciones de guitarra amazónica, órganos vintage Farfisa y timbales hipnóticos toman el Anfiteatro en una celebración abierta de la cumbia psicodélica peruana.',
    ],
    lineup: [
      { name: 'Los Mirlos del Futuro', time: '22:00', headliner: true },
      { name: 'Combo Huallaga', time: '20:45' },
      { name: 'Sonido Iquitos 78', time: '20:00' },
    ],
    tiers: [
      { id: 'ruedo', name: 'Ruedo Bailable Central', note: 'Explanada frontal de baile frente a la tarima', price: 110, status: 'available', remaining: 38 },
      { id: 'platea', name: 'Platea Escalonada', note: 'Graderías centrales con gran visibilidad', price: 85, status: 'available', remaining: 52 },
      { id: 'tribuna', name: 'Tribuna Superior', note: 'Vista panorámica de todo el anfiteatro', price: 65, status: 'available', remaining: 60 },
    ],
    editorialTag: 'PSICODELIA AMAZÓNICA',
    acoustic: 'Concha acústica al aire libre con refuerzo estéreo expandido',
    sale: 'preventa',
    saleLabel: 'PREVENTA ETAPA 2',
    image: { photo: u(P.stageTropical), poster: '/img/events/cumbia-cosmica.webp', alt: 'Concierto nocturno de cumbia con luces cálidas y público bailando', position: '50% 40%' },
    accent: 'lime',
  },
  {
    id: 'ev-003',
    slug: 'chicha-voltaje',
    code: 'AFR-2026-TRU-02',
    title: 'Chicha Voltaje',
    kicker: 'La chicha de los cuarenta años… con enchufe.',
    artist: 'Conjunto Voltaje + Las Guitarras del Chino',
    genre: 'cumbia-chicha',
    tags: ['Chicha', 'Guitarra surf', 'Baile'],
    city: 'Trujillo',
    district: 'Centro',
    venue: 'Coliseo Norte',
    address: 'Av. España, Trujillo',
    coordinates: '08°06′40″S 79°01′50″W',
    startsAt: '2026-11-28T20:30:00-05:00',
    doors: 'Puertas 19:30',
    ageRule: 'Mayores de 18.',
    description: [
      'Guitarras con eco, timbales y teclados de feria. Chicha Voltaje junta tres generaciones de músicos para una noche de baile que se siente como un cartel de neón pegado en la pared.',
      'Habrá espacio de baile abierto y zona de mesas en el segundo nivel.',
    ],
    lineup: [
      { name: 'Conjunto Voltaje', time: '22:30', headliner: true },
      { name: 'Las Guitarras del Chino', time: '21:15' },
      { name: 'Selva Beat', time: '20:30' },
    ],
    tiers: [
      { id: 'gral', name: 'General', note: 'Acceso a pista', price: 55, status: 'available', remaining: 64 },
      { id: 'mesa', name: 'Mesa (4 personas)', note: 'Segundo nivel, mesa reservada', price: 260, status: 'few', remaining: 9 },
    ],
    editorialTag: 'CHICHA ELÉCTRICA · NEÓN',
    acoustic: 'Coliseo techado con sistema puntual y retornos para pista de baile',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.confetti), poster: '/img/events/chicha-voltaje.webp', alt: 'Público bailando entre confeti y luces de colores', position: '50% 30%' },
    accent: 'lime',
  },
  {
    id: 'ev-004',
    slug: 'marea-baja',
    code: 'AFR-2026-LIM-07',
    title: 'Marea Baja · Gira Orilla',
    kicker: 'Canciones lentas para noches largas.',
    artist: 'Marea Baja + Sol de Invierno',
    genre: 'rock-indie',
    tags: ['Indie', 'Pop de guitarras', 'Acústico'],
    city: 'Lima',
    district: 'Barranco',
    venue: 'Sala Boreal',
    address: 'Barranco, Lima',
    coordinates: '12°08′55″S 77°01′20″W',
    startsAt: '2026-11-14T20:00:00-05:00',
    doors: 'Puertas 19:00',
    ageRule: 'Todo público.',
    description: [
      'Marea Baja presenta su gira Orilla en una sala íntima, con el sonido cuidado y las luces bajas. Un concierto para escuchar de principio a fin.',
      'Abre la noche Sol de Invierno con un set breve.',
    ],
    lineup: [
      { name: 'Marea Baja', time: '21:15', headliner: true },
      { name: 'Sol de Invierno', time: '20:15' },
    ],
    tiers: [
      { id: 'gral', name: 'General', note: 'De pie', price: 85, status: 'available', remaining: 41 },
      { id: 'butaca', name: 'Butaca', note: 'Asiento numerado', price: 130, status: 'available', remaining: 33 },
    ],
    editorialTag: 'SALA ÍNTIMA · GIRA ORILLA',
    acoustic: 'Sala tratada acústicamente para 400 personas, mezcla en cuadrafonía',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.nightSession), poster: '/img/events/marea-baja.webp', alt: 'Micrófono iluminado en una sala íntima con luz azul', position: '50% 50%' },
    accent: 'blue',
  },
  {
    id: 'evt-bruma-sillar',
    slug: 'volcan-en-frecuencia',
    code: 'AFR-2026-AQP-01',
    title: 'Volcán en Frecuencia: Gira Sur',
    kicker: 'Muros de guitarra y sillar.',
    artist: 'Bruma de Sillar + Fantasma del Misti',
    genre: 'rock-indie',
    tags: ['Shoegaze', 'Rock alternativo', '16 mm'],
    city: 'Arequipa',
    district: 'Centro Histórico',
    venue: 'Teatro Municipal de Arequipa',
    address: 'Centro Histórico, Arequipa',
    coordinates: '16°23′56″S 71°32′06″W',
    startsAt: '2026-11-28T20:30:00-05:00',
    doors: 'Puertas 19:30',
    ageRule: 'Todas las edades.',
    description: [
      'Muros de guitarras con distorsión analógica y proyecciones en 16 mm filmadas en las canteras de Añashuayco.',
      'Una velada irrepetible para el nuevo sonido alternativo arequipeño.',
    ],
    lineup: [
      { name: 'Bruma de Sillar', time: '22:00', headliner: true },
      { name: 'Fantasma del Misti', time: '21:00' },
      { name: 'Clubes de Invierno', time: '20:30' },
    ],
    tiers: [
      { id: 'platea-baja', name: 'Platea Baja Preferencial', note: 'Primeras 12 filas frente al escenario', price: 90, status: 'few', remaining: 28 },
      { id: 'platea-alta', name: 'Platea Alta', note: 'Sector central con acústica balanceada', price: 70, status: 'available', remaining: 55 },
      { id: 'galeria', name: 'Galería General', note: 'Nivel superior con vista completa', price: 55, status: 'available', remaining: 70 },
    ],
    editorialTag: 'CIRCUITO SUR · ROCK & SHOEGAZE',
    acoustic: 'Acústica de teatro clásico calibrada para rango dinámico extendido',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.visuals), poster: '/img/events/sotano-distorsion.webp', alt: 'Banda en escenario con proyecciones y luces de colores', position: '50% 40%' },
    accent: 'cream',
  },
  {
    id: 'ev-005',
    slug: 'gran-corso',
    code: 'AFR-2027-CAJ-01',
    title: 'Gran Corso de Carnaval',
    kicker: 'Comparsas, agua, color y música en la calle.',
    artist: 'Comparsa Los Colores + Banda Municipal Juvenil',
    genre: 'cultura',
    tags: ['Carnaval', 'Comparsas', 'Aire libre'],
    city: 'Cajamarca',
    district: 'Centro histórico',
    venue: 'Circuito del Corso',
    address: 'Centro histórico, Cajamarca',
    coordinates: '07°09′25″S 78°30′55″W',
    startsAt: '2027-02-27T15:00:00-05:00',
    doors: 'Inicio 15:00',
    ageRule: 'Todo público.',
    description: [
      'Un recorrido de comparsas, bandas y carros alegóricos con graderías numeradas. Es un evento al aire libre: lleva ropa que pueda mojarse y protector solar.',
      'La música sigue en las plazas hasta entrada la noche.',
    ],
    lineup: [
      { name: 'Comparsa Los Colores', time: '15:30', headliner: true },
      { name: 'Banda Municipal Juvenil', time: '16:30' },
      { name: 'Carros alegóricos', time: '17:30' },
    ],
    tiers: [
      { id: 'grada', name: 'Grada', note: 'Asiento en grada, sin numerar', price: 45, status: 'available', remaining: 72 },
      { id: 'palco', name: 'Palco', note: 'Zona techada, 4 asientos', price: 90, status: 'available', remaining: 40 },
    ],
    editorialTag: 'CARNAVAL · CALLE ABIERTA',
    acoustic: 'Recorrido urbano con bandas en vivo y estaciones de sonido en plazas',
    sale: 'preventa',
    saleLabel: 'PREVENTA CARNAVAL',
    image: { photo: u(P.confetti), poster: '/img/events/gran-corso.webp', alt: 'Confeti y serpentinas sobre una multitud con los brazos arriba', position: '50% 60%' },
    accent: 'amber',
  },
  {
    id: 'ev-006',
    slug: 'altiplano-sound',
    code: 'AFR-2026-CUS-02',
    title: 'Altiplano Sound System',
    kicker: 'Bajo profundo a más de tres mil metros.',
    artist: 'Apu Frequencies + DJ Quilla + Nina Wasi',
    genre: 'electronica',
    tags: ['Electrónica', 'Láser', 'Altura'],
    city: 'Cusco',
    district: 'Zona industrial',
    venue: 'Hangar Apu',
    address: 'Zona industrial, Cusco',
    coordinates: '13°32′10″S 71°56′40″W',
    startsAt: '2026-12-05T22:00:00-05:00',
    doors: 'Puertas 21:00',
    ageRule: 'Mayores de 18.',
    description: [
      'Un hangar, un sistema de sonido y un cielo de láseres. Altiplano Sound System junta a productores andinos y europeos en una noche de techno, bass y ritmos del sur.',
      'Se recomienda llegar aclimatado y con abrigo: dentro hay calor, fuera hay frío.',
    ],
    lineup: [
      { name: 'Apu Frequencies', time: '01:30', headliner: true },
      { name: 'DJ Quilla', time: '00:00' },
      { name: 'Nina Wasi', time: '22:30' },
    ],
    tiers: [
      { id: 'preventa', name: 'Preventa', note: 'Cupos limitados', price: 90, status: 'sold_out', remaining: 0 },
      { id: 'gral', name: 'General', note: 'Acceso a pista', price: 120, status: 'available', remaining: 35 },
    ],
    editorialTag: 'HANGAR · 3 399 M S. N. M.',
    acoustic: 'Sound system de 40 kW con matriz láser sincronizada',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.festivalLasers), poster: '/img/events/altiplano-sound.webp', alt: 'Láseres sobre el público en un hangar', position: '50% 50%' },
    accent: 'orange',
  },
  {
    id: 'evt-cordillera-fest',
    slug: 'cordillera-magnetica',
    code: 'AFR-2026-CUS-01',
    title: 'Festival Cordillera Magnética',
    kicker: 'Diez horas de electrónica orgánica y dub andino.',
    artist: '14 artistas en 2 escenarios · Edición Valle & Altura',
    genre: 'festivales',
    tags: ['Festival', 'Dub andino', 'Arte lumínico'],
    city: 'Cusco',
    district: 'Wanchaq',
    venue: 'Centro de Convenciones Cusco',
    address: 'Wanchaq, Cusco',
    coordinates: '13°31′20″S 71°58′10″W',
    startsAt: '2026-12-05T15:00:00-05:00',
    doors: 'Puertas 14:00',
    ageRule: 'Mayores de 18.',
    description: [
      'Desde las 3 de la tarde hasta la medianoche, Cordillera Magnética reúne a los proyectos más arriesgados de electrónica orgánica, dub andino y arte lumínico en el corazón del Cusco.',
    ],
    lineup: [
      { name: 'Apu Synth Modular', time: '23:00', headliner: true },
      { name: 'Matilde & Los Andes', time: '21:30', headliner: true },
      { name: 'Chakana Bass System', time: '20:00' },
      { name: 'Qosqo Dub Collective', time: '18:00' },
      { name: 'Inka Glitch', time: '16:00' },
    ],
    tiers: [
      { id: 'jornada', name: 'Pase Jornada Completa', note: 'Domo electrónico, patio principal y feria de sellos', price: 120, status: 'few', remaining: 18 },
      { id: 'experiencia', name: 'Pase Experiencia + Terraza', note: 'Terraza mirador, ingreso preferente y póster serigrafiado', price: 195, status: 'few', remaining: 9 },
    ],
    editorialTag: 'FESTIVAL · 10 HORAS DE MÚSICA',
    acoustic: 'Doble escenario (domo interior + patio exterior) sin cruces de horario',
    sale: 'ultimos',
    saleLabel: 'ÚLTIMOS ABONOS FASE 2',
    image: { photo: u(P.festivalLasers), poster: '/img/events/altiplano-sound.webp', alt: 'Escenario de festival con luces láser al anochecer', position: '50% 30%' },
    accent: 'teal',
  },
  {
    id: 'ev-007',
    slug: 'sotano-distorsion',
    code: 'AFR-2026-AQP-02',
    title: 'Sótano Distorsión',
    kicker: 'Rock ruidoso, sala pequeña, cero filtro.',
    artist: 'Perros del Misti + Ruido Blanco',
    genre: 'rock-indie',
    tags: ['Punk', 'Garage', 'Sala pequeña'],
    city: 'Arequipa',
    district: 'Centro',
    venue: 'La Cripta',
    address: 'Centro, Arequipa',
    coordinates: '16°23′50″S 71°32′15″W',
    startsAt: '2026-11-07T20:00:00-05:00',
    doors: 'Puertas 19:30',
    ageRule: 'Mayores de 18.',
    description: [
      'Cuatro bandas en una sala donde el público casi toca el escenario. Sin pantallas, sin filtro: solo amplificadores y ganas de saltar.',
      'Aforo reducido, entrada única.',
    ],
    lineup: [
      { name: 'Perros del Misti', time: '22:30', headliner: true },
      { name: 'Ruido Blanco', time: '21:45' },
      { name: 'Los Cráteres', time: '21:00' },
      { name: 'Cero Absoluto', time: '20:15' },
    ],
    tiers: [{ id: 'unica', name: 'Entrada única', note: 'De pie', price: 40, status: 'few', remaining: 16 }],
    editorialTag: 'SÓTANO · AFORO 180',
    acoustic: 'Backline compartido y PA de club a ras de piso',
    sale: 'ultimos',
    saleLabel: 'ÚLTIMAS ENTRADAS',
    image: { photo: u(P.guitarBacklit), poster: '/img/events/sotano-distorsion.webp', alt: 'Guitarrista a contraluz entre humo y reflectores', position: '50% 40%' },
    accent: 'cream',
  },
  {
    id: 'evt-killa-cypher',
    slug: 'killa-bass-cypher',
    code: 'AFR-2026-LIM-03',
    title: 'Bloque 01: Killa Bass & Cypher en Vivo',
    kicker: 'Sin vallas, sin distancia, escenario al centro.',
    artist: 'Killa Bass Collective + Sombra 14',
    genre: 'urbana',
    tags: ['Hip-hop', 'Grime', 'Cypher'],
    city: 'Lima',
    district: 'Barranco',
    venue: 'Galpón Industrial Bajada de Baños',
    address: 'Bajada de Baños, Barranco',
    coordinates: '12°08′32″S 77°01′29″W',
    startsAt: '2026-12-11T22:00:00-05:00',
    doors: 'Puertas 21:00',
    ageRule: 'Mayores de 18.',
    description: [
      'Sin vallas ni distancias: el escenario se instala al centro del galpón para una sesión intensa de hip-hop contemporáneo, grime, R&B oscuro y beats en vivo con visuales reactivos.',
    ],
    lineup: [
      { name: 'Killa Bass Collective', time: '00:00', headliner: true },
      { name: 'Sombra 14', time: '23:00' },
      { name: 'Norte Crudo', time: '22:30' },
      { name: 'Aylin Beats', time: '01:15' },
    ],
    tiers: [
      { id: 'caldera', name: 'Pista Caldera 360°', note: 'A nivel de piso alrededor del escenario central', price: 60, status: 'available', remaining: 44 },
      { id: 'pasarela', name: 'Pasarela Industrial Superior', note: 'Balcón de acero con vista cenital del cypher', price: 95, status: 'few', remaining: 16 },
    ],
    editorialTag: 'ESCENARIO CALDERA 360°',
    acoustic: 'Torres de subgraves en cuatro esquinas para presión sonora uniforme',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.urbanMic), poster: '/img/events/techno-altura.webp', alt: 'Artista urbano en escenario con iluminación roja intensa', position: '50% 35%' },
    accent: 'magenta',
  },
  {
    id: 'ev-008',
    slug: 'tropicalia-sunset',
    code: 'AFR-2026-PIU-01',
    title: 'Tropicalia Sunset',
    kicker: 'Atardecer, pies en la arena, ritmo tropical.',
    artist: 'Sabor Costeño + DJ Brisa',
    genre: 'fiestas',
    tags: ['Tropical', 'Playa', 'Atardecer'],
    city: 'Máncora',
    district: 'Playa Máncora',
    venue: 'Club de Playa Marea',
    address: 'Playa Máncora, Piura',
    coordinates: '04°06′20″S 81°02′50″W',
    startsAt: '2026-12-27T16:00:00-05:00',
    doors: 'Puertas 15:00',
    ageRule: 'Mayores de 18.',
    description: [
      'Música tropical desde la tarde hasta bien entrada la noche, con el sol cayendo sobre el mar. Pista sobre arena y áreas de descanso.',
      'Lleva calzado que puedas mojar y protector solar.',
    ],
    lineup: [
      { name: 'Sabor Costeño', time: '19:00', headliner: true },
      { name: 'DJ Brisa', time: '17:00' },
      { name: 'Trío Marejada', time: '16:00' },
    ],
    tiers: [
      { id: 'gral', name: 'General', note: 'Acceso a la pista de arena', price: 95, status: 'available', remaining: 58 },
      { id: 'lounge', name: 'Lounge', note: 'Zona de sillones frente al mar', price: 210, status: 'few', remaining: 11 },
    ],
    editorialTag: 'SUNSET · PISTA DE ARENA',
    acoustic: 'Escenario de playa orientado al mar con monitoreo de viento',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.sunsetFest), poster: '/img/events/tropicalia-playa.webp', alt: 'Público al atardecer frente a un escenario junto al mar', position: '50% 55%' },
    accent: 'amber',
  },
  {
    id: 'evt-huamanga-cuerdas',
    slug: 'retablo-acustico',
    code: 'AFR-2026-AYA-01',
    title: 'Retablo Acústico: Cantos de Quebrada y Acero',
    kicker: 'Quechua, castellano y guitarra bajo el cielo de Huamanga.',
    artist: 'Illariy Huamán & Ensamble San Cristóbal',
    genre: 'cultura',
    tags: ['Canción andina', 'Quechua', 'Patio colonial'],
    city: 'Ayacucho',
    district: 'Centro Histórico de Huamanga',
    venue: 'Patio de Piedra San Cristóbal',
    address: 'Centro Histórico, Huamanga',
    coordinates: '13°09′47″S 74°13′25″W',
    startsAt: '2026-12-18T19:30:00-05:00',
    doors: 'Puertas 18:45',
    ageRule: 'Todas las edades.',
    description: [
      'Una experiencia de escucha profunda bajo el cielo de Huamanga. Guitarra ayacuchana contemporánea, arpa procesada y poesía sonora en quechua y castellano dentro de un patio colonial.',
    ],
    lineup: [
      { name: 'Illariy Huamán', time: '20:30', headliner: true },
      { name: 'Ensamble San Cristóbal', time: '19:45' },
      { name: 'Dúo Bordón Contemporáneo', time: '21:30' },
    ],
    tiers: [
      { id: 'butaca', name: 'Butaca Patio de Piedra', note: 'Numerada frente al ensamble', price: 75, status: 'available', remaining: 30 },
      { id: 'arcos', name: 'Galería de Arcos', note: 'Bajo los portales, acústica natural envolvente', price: 45, status: 'available', remaining: 48 },
    ],
    editorialTag: 'SESIÓN DE ARQUITECTURA & SONIDO',
    acoustic: 'Microfonía de cinta e iluminación arquitectónica cálida',
    sale: 'preventa',
    saleLabel: 'AFORO ÍNTIMO · 250 BUTACAS',
    image: { photo: u(P.intimate), poster: '/img/events/noche-de-teatro.webp', alt: 'Concierto acústico íntimo con iluminación cálida', position: '50% 50%' },
    accent: 'amber',
  },
  {
    id: 'ev-009',
    slug: 'voces-del-rio',
    code: 'AFR-2027-IQT-01',
    title: 'Voces del Río',
    kicker: 'Cantos amazónicos bajo la luna llena.',
    artist: 'Coro Ribereño + Ayahuma',
    genre: 'cultura',
    tags: ['Amazonía', 'Fusión', 'Aire libre'],
    city: 'Iquitos',
    district: 'Malecón',
    venue: 'Anfiteatro del Río',
    address: 'Malecón, Iquitos',
    coordinates: '03°44′55″S 73°14′50″W',
    startsAt: '2027-01-16T19:30:00-05:00',
    doors: 'Puertas 18:30',
    ageRule: 'Todo público.',
    description: [
      'Música de la selva y fusión contemporánea frente al río. Un concierto al aire libre pensado para escuchar con calma y cantar al final.',
      'Se recomienda repelente y ropa ligera.',
    ],
    lineup: [
      { name: 'Coro Ribereño', time: '20:30', headliner: true },
      { name: 'Ayahuma', time: '19:45' },
    ],
    tiers: [
      { id: 'gral', name: 'General', note: 'Graderías sin numerar', price: 50, status: 'available', remaining: 66 },
      { id: 'frente', name: 'Frente al río', note: 'Primeras filas numeradas', price: 80, status: 'available', remaining: 37 },
    ],
    editorialTag: 'AMAZONÍA · LUNA LLENA',
    acoustic: 'Anfiteatro abierto frente al Itaya con refuerzo acústico mínimo',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.stageTropical), poster: '/img/events/voces-del-rio.webp', alt: 'Escenario nocturno al aire libre con luces cálidas', position: '50% 60%' },
    accent: 'teal',
  },
  {
    id: 'ev-010',
    slug: 'techno-en-las-alturas',
    code: 'AFR-2026-JUN-01',
    title: 'Techno en las Alturas',
    kicker: 'Un túnel de luz y cuatro horas sin parar.',
    artist: 'Núcleo + Frecuencia 3200 + Vector',
    genre: 'electronica',
    tags: ['Techno', 'Visuales', 'After'],
    city: 'Huancayo',
    district: 'Zona industrial',
    venue: 'Nave Industrial 3200',
    address: 'Zona industrial, Huancayo',
    coordinates: '12°04′00″S 75°12′35″W',
    startsAt: '2026-11-14T23:00:00-05:00',
    doors: 'Puertas 22:00',
    ageRule: 'Mayores de 18.',
    description: [
      'Una nave industrial convertida en túnel de luz. Techno continuo con visuales sincronizados y una pista pensada para bailar sin mirar el reloj.',
      'No hay ingreso después de las 02:00.',
    ],
    lineup: [
      { name: 'Núcleo', time: '02:00', headliner: true },
      { name: 'Frecuencia 3200', time: '00:30' },
      { name: 'Vector', time: '23:00' },
    ],
    tiers: [
      { id: 'gral', name: 'General', note: 'Acceso a pista', price: 75, status: 'available', remaining: 49 },
      { id: 'after', name: 'After pass', note: 'Incluye acceso al after', price: 110, status: 'few', remaining: 13 },
    ],
    editorialTag: 'TÚNEL DE LUZ · 4 HORAS',
    acoustic: 'Nave de 3 200 m² con sistema en herradura y visuales mapeados',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.djBooth), poster: '/img/events/techno-altura.webp', alt: 'Cabina de DJ entre luces y humo', position: '50% 40%' },
    accent: 'cyan',
  },
  {
    id: 'ev-011',
    slug: 'noche-de-salsa-dura',
    code: 'AFR-2026-LIM-08',
    title: 'Noche de Salsa Dura',
    kicker: 'Orquesta en vivo, pista llena.',
    artist: 'Orquesta Mambo Azul',
    genre: 'fiestas',
    tags: ['Salsa', 'Orquesta en vivo', 'Baile'],
    city: 'Lima',
    district: 'Lince',
    venue: 'Club Mambo Azul',
    address: 'Lince, Lima',
    coordinates: '12°05′05″S 77°02′10″W',
    startsAt: '2026-10-30T21:30:00-05:00',
    doors: 'Puertas 20:30',
    ageRule: 'Mayores de 18.',
    description: [
      'Orquesta de doce músicos, metales al frente y una pista que se llena desde el primer tema. Incluye una clase de pasos básicos antes del concierto.',
    ],
    lineup: [
      { name: 'Orquesta Mambo Azul', time: '22:30', headliner: true },
      { name: 'Clase de baile', time: '21:30' },
    ],
    tiers: [
      { id: 'gral', name: 'General', note: 'Acceso a pista', price: 60, status: 'available', remaining: 31 },
      { id: 'mesa', name: 'Mesa (4 personas)', note: 'Mesa reservada', price: 280, status: 'few', remaining: 8 },
    ],
    editorialTag: 'ORQUESTA DE 12 · PISTA LLENA',
    acoustic: 'Club con tarima frontal y metales microfoneados al frente',
    sale: 'ultimos',
    saleLabel: 'ÚLTIMAS MESAS',
    image: { photo: u(P.bigStage, 1200), poster: '/img/events/salsa-dura.webp', alt: 'Orquesta en escenario bajo luces de colores', position: '50% 55%' },
    accent: 'magenta',
  },
  {
    id: 'ev-012',
    slug: 'noche-de-teatro',
    code: 'AFR-2026-AQP-03',
    title: 'Noche de Teatro · Orquesta Joven',
    kicker: 'Una orquesta joven, un telón rojo, una sola luz.',
    artist: 'Orquesta Joven de Arequipa',
    genre: 'cultura',
    tags: ['Orquesta', 'Clásica', 'Teatro'],
    city: 'Arequipa',
    district: 'Centro',
    venue: 'Teatro Municipal',
    address: 'Centro, Arequipa',
    coordinates: '16°23′56″S 71°32′06″W',
    startsAt: '2026-11-19T19:00:00-05:00',
    doors: 'Puertas 18:15',
    ageRule: 'Todo público.',
    description: [
      'La Orquesta Joven presenta un programa de obras latinoamericanas del siglo XX y estrenos de compositores jóvenes, en un teatro de aforo medio y acústica cuidada.',
    ],
    lineup: [
      { name: 'Orquesta Joven', time: '19:00', headliner: true },
      { name: 'Estreno: “Cielo de Ceniza”', time: '20:15' },
    ],
    tiers: [
      { id: 'platea', name: 'Platea', note: 'Asiento numerado', price: 65, status: 'available', remaining: 42 },
      { id: 'balcon', name: 'Balcón', note: 'Asiento numerado', price: 40, status: 'available', remaining: 57 },
    ],
    editorialTag: 'REPERTORIO LATINOAMERICANO',
    acoustic: 'Teatro a la italiana sin amplificación, concha acústica móvil',
    sale: 'general',
    saleLabel: 'VENTA GENERAL',
    image: { photo: u(P.orchestra), poster: '/img/events/noche-de-teatro.webp', alt: 'Orquesta sobre un escenario de teatro', position: '50% 50%' },
    accent: 'orange',
  },
  {
    id: 'evt-huanchaco-tropico',
    slug: 'tropico-norte',
    code: 'AFR-2027-TRU-01',
    title: 'Trópico Norte: Sesión de Marea Alta',
    kicker: 'Bronces tropicales frente a los caballitos de totora.',
    artist: 'Orquesta Brisa de Moche + Costa Magnética',
    genre: 'festivales',
    tags: ['Sunset', 'Bronces', 'Frente al mar'],
    city: 'Trujillo',
    district: 'Huanchaco',
    venue: 'Explanada Costera Huanchaco',
    address: 'Huanchaco, Trujillo',
    coordinates: '08°04′44″S 79°07′15″W',
    startsAt: '2027-01-09T16:30:00-05:00',
    doors: 'Puertas 15:30',
    ageRule: 'Mayores de 18.',
    description: [
      'El inicio de la temporada en el norte peruano: bronces tropicales, funk costero y electrónica orgánica desde la caída del sol frente a los caballitos de totora hasta la medianoche.',
    ],
    lineup: [
      { name: 'Orquesta Brisa de Moche', time: '21:00', headliner: true },
      { name: 'Costa Magnética', time: '19:30' },
      { name: 'Los Caimanes del Groove', time: '18:00' },
      { name: 'DJ Mar Brava', time: '16:30' },
    ],
    tiers: [
      { id: 'marea', name: 'Sector Marea (General)', note: 'Explanada principal y zona gastronómica norteña', price: 75, status: 'available', remaining: 62 },
      { id: 'deck', name: 'Deck Pacífico Elevado', note: 'Plataforma con vista al escenario y la puesta de sol', price: 130, status: 'few', remaining: 22 },
    ],
    editorialTag: 'SUNSET SESSION · FRENTE AL MAR',
    acoustic: 'Escenario abierto orientado al océano con torres de retardo perimetrales',
    sale: 'general',
    saleLabel: 'VENTA GENERAL VERANO',
    image: { photo: u(P.sunsetFest), poster: '/img/events/tropicalia-playa.webp', alt: 'Festival al atardecer frente al mar', position: '50% 45%' },
    accent: 'orange',
  },
  {
    id: 'evt-boveda-acustica',
    slug: 'boveda-sonora',
    code: 'AFR-2027-LIM-04',
    title: 'Bóveda Sonora #09: Síntesis & Arquitectura',
    kicker: 'Piano preparado, cuerdas y láser en una casona.',
    artist: 'Clara Vértiz + Ensamble Electroacústico Lima',
    genre: 'cultura',
    tags: ['Electroacústica', 'Instalación', 'Casona'],
    city: 'Lima',
    district: 'Centro Histórico',
    venue: 'Casona Lampa · Patio de los Espejos',
    address: 'Jr. Lampa, Centro de Lima',
    coordinates: '12°02′51″S 77°01′42″W',
    startsAt: '2027-01-16T20:00:00-05:00',
    doors: 'Puertas 19:15',
    ageRule: 'Mayores de 16.',
    description: [
      'Novena edición del ciclo que interviene arquitectura patrimonial limeña con piano preparado, cuarteto de cuerdas y proyección láser volumétrica.',
    ],
    lineup: [
      { name: 'Clara Vértiz', time: '20:30', headliner: true },
      { name: 'Ensamble Electroacústico Lima', time: '21:30' },
    ],
    tiers: [
      { id: 'central', name: 'Butaca Central Inmersiva', note: 'En el centro del campo octofónico', price: 90, status: 'sold_out', remaining: 0 },
    ],
    editorialTag: 'INSTALACIÓN LUMÍNICA & PIANO PREPARADO',
    acoustic: 'Sonido octofónico envolvente diseñado para patio patrimonial',
    sale: 'agotado',
    saleLabel: 'AFORO COMPLETO',
    image: { photo: u(P.lightInstall), poster: '/img/events/marea-baja.webp', alt: 'Instalación lumínica en casona durante un concierto experimental', position: '50% 50%' },
    accent: 'blue',
  },
];

export const HERO_IMAGE = {
  src: '/img/hero-pulso.webp',
  alt: 'Multitud a contraluz bajo haces de luz naranja en un festival',
};

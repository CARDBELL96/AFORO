import { EVENT_PHOTOGRAPHY } from './photography';

// DATOS DE DEMOSTRACIÓN. Artistas reales en eventos ficticios; sin venta oficial. Recintos, precios y fechas son DEMO.
// Modelo unificado de AFORO Fusion: combina la ficha emocional de Aforo (Claude: slug, acento,
// kicker, line-up con horarios) con la ficha técnica de tf (Gemini: código, coordenadas, sectores
// con disponibilidad, estado de venta y perfil acústico).
// Cuando exista backend, solo hay que sustituir `src/data/repository.ts`.

export type GenreId = 'rock-indie' | 'cumbia-chicha' | 'electronica' | 'urbana' | 'festivales' | 'cultura' | 'fiestas' | 'folclore' | 'metal-punk' | 'jazz-acustica';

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

export interface EventPhotography {
  src: string;
  srcSet: string;
  portrait: string;
  portraitSrcSet: string;
  hero?: string;
  heroSrcSet?: string;
  alt: string;
  kind: 'artist' | 'environment';
  position: string;
  credit: {
    author: string;
    source: string;
    license: string;
    licenseUrl: string;
    changes: string;
    details: string;
  };
}

export interface EventImage {
  /** Recurso editorial primario local; puede ser arte DEMO original. */
  photo: string;
  /** Variante vertical local y respaldo sin conexión. */
  poster: string;
  alt: string;
  position?: string;
  /** Fotografía de archivo verificada; los recursos SVG anteriores siguen como respaldo. */
  photography?: EventPhotography;
  responsive?: {src:string; srcSet:string};
  illustration?: boolean;
  /** Caso reservado cuando el artista no cuenta aún con fotografía autorizada verificada. */
  pendingPhoto?: boolean;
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
  academicDemo?: boolean;
  territory?: {department:string; territoryUnit:string; province:string; district:string; ubigeo:string};
}

export const GENRES: Genre[] = [
  { id: 'rock-indie', label: 'Rock & Indie', blurb: 'Guitarras, sótanos y voces rotas.' },
  { id: 'cumbia-chicha', label: 'Cumbia & Chicha', blurb: 'Órgano psicodélico, baile y barrio.' },
  { id: 'electronica', label: 'Electrónica', blurb: 'Bajo profundo, luz y altura.' },
  { id: 'urbana', label: 'Urbana', blurb: 'Barras crudas, 808 y cypher en vivo.' },
  { id: 'festivales', label: 'Festivales', blurb: 'Varios escenarios, un solo latido.' },
  { id: 'cultura', label: 'Carnaval & Cultura', blurb: 'Tradición viva, formas nuevas.' },
  { id: 'fiestas', label: 'Fiestas & Tropical', blurb: 'Salsa, playa y madrugada.' },
  { id: 'folclore', label: 'Folclore & Andina', blurb: 'Peñas, charangos y voces del Ande.' },
  { id: 'metal-punk', label: 'Metal & Punk', blurb: 'Riffs, distorsión y escena independiente.' },
  { id: 'jazz-acustica', label: 'Jazz & Acústica', blurb: 'Improvisación y conciertos de pequeño formato.' },
];

/** Veinte propuestas DEMO aprobadas por dirección; no son conciertos confirmados. */
const DEMO_EVENTS: AforoEvent[] = [
  {
    "id": "demo-f2-the-1975-aforo-sessions",
    "slug": "the-1975-aforo-sessions",
    "code": "AFR-DEMO-26-01",
    "title": "The 1975 — AFORO Sessions",
    "kicker": "Un espacio entre el ruido y el silencio.",
    "artist": "The 1975",
    "genre": "rock-indie",
    "tags": [
      "Indie / Alternative",
      "TOP",
      "DEMO"
    ],
    "city": "Lima",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Lima",
    "address": "Ubicación ficticia de demostración — Lima",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2026-12-18T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Ventanas de luz, sintetizadores y guitarras: una exploración editorial del pop alternativo.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "The 1975",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 180,
        "status": "available",
        "remaining": 55
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 220,
        "status": "available",
        "remaining": 32
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 250,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "TOP · DEMO",
    "acoustic": "Indie / Alternative · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/the-1975-aforo-sessions-wide.svg",
      "poster": "/img/events/the-1975-aforo-sessions-poster.svg",
      "alt": "Arte editorial DEMO original para The 1975: window. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "cream",
    "featured": true
  },
  {
    "id": "demo-f2-cigarettes-after-sex",
    "slug": "cigarettes-after-sex",
    "code": "AFR-DEMO-26-02",
    "title": "Cigarettes After Sex",
    "kicker": "La noche, en cámara lenta.",
    "artist": "Cigarettes After Sex",
    "genre": "rock-indie",
    "tags": [
      "Dream Pop / Slowcore",
      "ATMÓSFERA",
      "DEMO"
    ],
    "city": "Arequipa",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Arequipa",
    "address": "Ubicación ficticia de demostración — Arequipa",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2026-12-19T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Capas de reverb y una atmósfera íntima para imaginar una sesión de dream pop.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Cigarettes After Sex",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 150,
        "status": "available",
        "remaining": 56
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 190,
        "status": "available",
        "remaining": 33
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 220,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "ATMÓSFERA · DEMO",
    "acoustic": "Dream Pop / Slowcore · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/cigarettes-after-sex-wide.svg",
      "poster": "/img/events/cigarettes-after-sex-poster.svg",
      "alt": "Arte editorial DEMO original para Cigarettes After Sex: haze. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "cream",
    "featured": false
  },
  {
    "id": "demo-f2-mustard-service",
    "slug": "mustard-service",
    "code": "AFR-DEMO-26-03",
    "title": "Mustard Service",
    "kicker": "El lado cálido de la cinta.",
    "artist": "Mustard Service",
    "genre": "rock-indie",
    "tags": [
      "Indie Rock / Zest Pop",
      "ANALÓGICO",
      "DEMO"
    ],
    "city": "Trujillo",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Trujillo",
    "address": "Ubicación ficticia de demostración — Trujillo",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2026-12-20T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Guitarras de aire retro y melodías ligeras: un encuentro imaginado con el zest pop.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Mustard Service",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 85,
        "status": "available",
        "remaining": 57
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 125,
        "status": "available",
        "remaining": 34
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 155,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "ANALÓGICO · DEMO",
    "acoustic": "Indie Rock / Zest Pop · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/mustard-service-wide.svg",
      "poster": "/img/events/mustard-service-poster.svg",
      "alt": "Arte editorial DEMO original para Mustard Service: cassette. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "amber",
    "featured": false
  },
  {
    "id": "demo-f2-los-vaguens",
    "slug": "los-vaguens",
    "code": "AFR-DEMO-26-04",
    "title": "Los Vaguens",
    "kicker": "Fuera del margen.",
    "artist": "Los Vaguens",
    "genre": "rock-indie",
    "tags": [
      "Indie / Alternativo",
      "SUBSUELO",
      "DEMO"
    ],
    "city": "Ayacucho",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Ayacucho",
    "address": "Ubicación ficticia de demostración — Ayacucho",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2026-12-26T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Una propuesta DEMO de escucha alternativa, con dirección gráfica de fanzine independiente.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Los Vaguens",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 45,
        "status": "few",
        "remaining": 8
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 85,
        "status": "available",
        "remaining": 35
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 115,
        "status": "sold_out",
        "remaining": 0
      }
    ],
    "editorialTag": "SUBSUELO · DEMO",
    "acoustic": "Indie / Alternativo · propuesta de escucha DEMO",
    "sale": "ultimos",
    "saleLabel": "ÚLTIMAS · DEMO",
    "image": {
      "photo": "/img/events/los-vaguens-wide.svg",
      "poster": "/img/events/los-vaguens-poster.svg",
      "alt": "Arte editorial DEMO original para Los Vaguens: zine. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "orange",
    "featured": false
  },
  {
    "id": "demo-f2-coldplay-colors-experience",
    "slug": "coldplay-colors-experience",
    "code": "AFR-DEMO-26-05",
    "title": "Coldplay — Colors Experience",
    "kicker": "Todos los colores de una noche.",
    "artist": "Coldplay",
    "genre": "rock-indie",
    "tags": [
      "Pop Rock",
      "DESTACADO",
      "DEMO"
    ],
    "city": "Lima",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Lima",
    "address": "Ubicación ficticia de demostración — Lima",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-01-09T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Pop rock de gran formato imaginado como un recorrido entre luz y color.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Coldplay",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 240,
        "status": "available",
        "remaining": 59
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 280,
        "status": "available",
        "remaining": 36
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 310,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "DESTACADO · DEMO",
    "acoustic": "Pop Rock · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/coldplay-colors-experience-wide.svg",
      "poster": "/img/events/coldplay-colors-experience-poster.svg",
      "alt": "Arte editorial DEMO original para Coldplay: ribbons. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "blue",
    "featured": true
  },
  {
    "id": "demo-f2-bad-bunny-urban-night",
    "slug": "bad-bunny-urban-night",
    "code": "AFR-DEMO-26-06",
    "title": "Bad Bunny — Urban Night",
    "kicker": "La ciudad cambia de frecuencia.",
    "artist": "Bad Bunny",
    "genre": "urbana",
    "tags": [
      "Urbano",
      "POPULAR",
      "DEMO"
    ],
    "city": "Lima",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Lima",
    "address": "Ubicación ficticia de demostración — Lima",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-01-15T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Una noche urbana ficticia entre graves profundos, espacio escénico y ritmo.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Bad Bunny",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 220,
        "status": "available",
        "remaining": 60
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 260,
        "status": "available",
        "remaining": 37
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 290,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "POPULAR · DEMO",
    "acoustic": "Urbano · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/bad-bunny-urban-night-wide.svg",
      "poster": "/img/events/bad-bunny-urban-night-poster.svg",
      "alt": "Arte editorial DEMO original para Bad Bunny: city. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "amber",
    "featured": false
  },
  {
    "id": "demo-f2-feid-ferxxo-session",
    "slug": "feid-ferxxo-session",
    "code": "AFR-DEMO-26-07",
    "title": "Feid — Ferxxo Session",
    "kicker": "Verde después de medianoche.",
    "artist": "Feid",
    "genre": "urbana",
    "tags": [
      "Reguetón",
      "POPULAR",
      "DEMO"
    ],
    "city": "Arequipa",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Arequipa",
    "address": "Ubicación ficticia de demostración — Arequipa",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-01-22T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Reguetón y pulso nocturno en una sesión conceptual con acento verde contenido.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Feid",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 160,
        "status": "available",
        "remaining": 61
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 200,
        "status": "available",
        "remaining": 38
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 230,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "POPULAR · DEMO",
    "acoustic": "Reguetón · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/feid-ferxxo-session-wide.svg",
      "poster": "/img/events/feid-ferxxo-session-poster.svg",
      "alt": "Arte editorial DEMO original para Feid: greenhouse. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "lime",
    "featured": false
  },
  {
    "id": "demo-f2-rufus-du-sol-after-dark",
    "slug": "rufus-du-sol-after-dark",
    "code": "AFR-DEMO-26-08",
    "title": "RÜFÜS DU SOL — After Dark",
    "kicker": "El paisaje también tiene pulso.",
    "artist": "RÜFÜS DU SOL",
    "genre": "electronica",
    "tags": [
      "Electrónica",
      "DESTACADO",
      "DEMO"
    ],
    "city": "Cusco",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Cusco",
    "address": "Ubicación ficticia de demostración — Cusco",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-01-29T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Electrónica atmosférica y horizontes abiertos para un viaje de escucha imaginario.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "RÜFÜS DU SOL",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 170,
        "status": "available",
        "remaining": 62
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 210,
        "status": "available",
        "remaining": 39
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 240,
        "status": "sold_out",
        "remaining": 0
      }
    ],
    "editorialTag": "DESTACADO · DEMO",
    "acoustic": "Electrónica · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/rufus-du-sol-after-dark-wide.svg",
      "poster": "/img/events/rufus-du-sol-after-dark-poster.svg",
      "alt": "Arte editorial DEMO original para RÜFÜS DU SOL: dunes. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "teal",
    "featured": true
  },
  {
    "id": "demo-f2-martin-garrix-electronic-night",
    "slug": "martin-garrix-electronic-night",
    "code": "AFR-DEMO-26-09",
    "title": "Martin Garrix — Electronic Night",
    "kicker": "Luz en movimiento.",
    "artist": "Martin Garrix",
    "genre": "electronica",
    "tags": [
      "EDM",
      "POPULAR",
      "DEMO"
    ],
    "city": "Lima",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Lima",
    "address": "Ubicación ficticia de demostración — Lima",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-01-30T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Una exploración visual de la energía EDM con prismas y haces de escenario.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Martin Garrix",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 180,
        "status": "few",
        "remaining": 8
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 220,
        "status": "available",
        "remaining": 40
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 250,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "POPULAR · DEMO",
    "acoustic": "EDM · propuesta de escucha DEMO",
    "sale": "ultimos",
    "saleLabel": "ÚLTIMAS · DEMO",
    "image": {
      "photo": "/img/events/martin-garrix-electronic-night-wide.svg",
      "poster": "/img/events/martin-garrix-electronic-night-poster.svg",
      "alt": "Arte editorial DEMO original para Martin Garrix: prism. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "cyan",
    "featured": false
  },
  {
    "id": "demo-f2-mon-laferte-noche-de-autor",
    "slug": "mon-laferte-noche-de-autor",
    "code": "AFR-DEMO-26-10",
    "title": "Mon Laferte — Noche de Autor",
    "kicker": "La voz deja huella.",
    "artist": "Mon Laferte",
    "genre": "rock-indie",
    "tags": [
      "Alternativo",
      "EDITORIAL",
      "DEMO"
    ],
    "city": "Cusco",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Cusco",
    "address": "Ubicación ficticia de demostración — Cusco",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-02-05T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Una noche de autor ficticia, íntima y teatral, guiada por texturas y contraste.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Mon Laferte",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 110,
        "status": "available",
        "remaining": 64
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 150,
        "status": "available",
        "remaining": 41
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 180,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "EDITORIAL · DEMO",
    "acoustic": "Alternativo · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/mon-laferte-noche-de-autor-wide.svg",
      "poster": "/img/events/mon-laferte-noche-de-autor-poster.svg",
      "alt": "Arte editorial DEMO original para Mon Laferte: flower. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "magenta",
    "featured": false
  },
  {
    "id": "demo-f2-grupo-5-fiesta-nortena",
    "slug": "grupo-5-fiesta-nortena",
    "code": "AFR-DEMO-26-11",
    "title": "Grupo 5 — Fiesta Norteña",
    "kicker": "El norte marca el paso.",
    "artist": "Grupo 5",
    "genre": "cumbia-chicha",
    "tags": [
      "Cumbia",
      "NACIONAL",
      "DEMO"
    ],
    "city": "Trujillo",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Trujillo",
    "address": "Ubicación ficticia de demostración — Trujillo",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2026-12-27T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "La energía de la cumbia norteña inspira esta propuesta de fiesta de demostración.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Grupo 5",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 70,
        "status": "available",
        "remaining": 65
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 110,
        "status": "available",
        "remaining": 42
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 140,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "NACIONAL · DEMO",
    "acoustic": "Cumbia · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/grupo-5-fiesta-nortena-wide.svg",
      "poster": "/img/events/grupo-5-fiesta-nortena-poster.svg",
      "alt": "Arte editorial DEMO original para Grupo 5: brass. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "amber",
    "featured": false
  },
  {
    "id": "demo-f2-corazon-serrano-en-vivo",
    "slug": "corazon-serrano-en-vivo",
    "code": "AFR-DEMO-26-12",
    "title": "Corazón Serrano — En Vivo",
    "kicker": "Una melodía que se comparte.",
    "artist": "Corazón Serrano",
    "genre": "cumbia-chicha",
    "tags": [
      "Cumbia",
      "NACIONAL",
      "DEMO"
    ],
    "city": "Huancayo",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Huancayo",
    "address": "Ubicación ficticia de demostración — Huancayo",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-01-16T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Cumbia y encuentro colectivo en una propuesta gráfica de pliegues y movimiento.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Corazón Serrano",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 65,
        "status": "available",
        "remaining": 66
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 105,
        "status": "available",
        "remaining": 43
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 135,
        "status": "sold_out",
        "remaining": 0
      }
    ],
    "editorialTag": "NACIONAL · DEMO",
    "acoustic": "Cumbia · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/corazon-serrano-en-vivo-wide.svg",
      "poster": "/img/events/corazon-serrano-en-vivo-poster.svg",
      "alt": "Arte editorial DEMO original para Corazón Serrano: fan. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "magenta",
    "featured": false
  },
  {
    "id": "demo-f2-armonia-10-noche-de-cumbia",
    "slug": "armonia-10-noche-de-cumbia",
    "code": "AFR-DEMO-26-13",
    "title": "Armonía 10 — Noche de Cumbia",
    "kicker": "Diez formas de seguir bailando.",
    "artist": "Armonía 10",
    "genre": "cumbia-chicha",
    "tags": [
      "Cumbia",
      "NACIONAL",
      "DEMO"
    ],
    "city": "Arequipa",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Arequipa",
    "address": "Ubicación ficticia de demostración — Arequipa",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-01-23T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "El teclado y el ritmo tropical inspiran esta noche de cumbia enteramente simulada.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Armonía 10",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 60,
        "status": "available",
        "remaining": 67
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 100,
        "status": "available",
        "remaining": 44
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 130,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "NACIONAL · DEMO",
    "acoustic": "Cumbia · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/armonia-10-noche-de-cumbia-wide.svg",
      "poster": "/img/events/armonia-10-noche-de-cumbia-poster.svg",
      "alt": "Arte editorial DEMO original para Armonía 10: keys. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "orange",
    "featured": false
  },
  {
    "id": "demo-f2-daniela-darcourt-salsa-night",
    "slug": "daniela-darcourt-salsa-night",
    "code": "AFR-DEMO-26-14",
    "title": "Daniela Darcourt — Salsa Night",
    "kicker": "La pista es una conversación.",
    "artist": "Daniela Darcourt",
    "genre": "fiestas",
    "tags": [
      "Salsa",
      "NACIONAL",
      "DEMO"
    ],
    "city": "Lima",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Lima",
    "address": "Ubicación ficticia de demostración — Lima",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-02-06T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Una experiencia ficticia de salsa, luz teatral y ritmo que invita a moverse.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Daniela Darcourt",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 90,
        "status": "available",
        "remaining": 68
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 130,
        "status": "available",
        "remaining": 45
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 160,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "NACIONAL · DEMO",
    "acoustic": "Salsa · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/daniela-darcourt-salsa-night-wide.svg",
      "poster": "/img/events/daniela-darcourt-salsa-night-poster.svg",
      "alt": "Arte editorial DEMO original para Daniela Darcourt: stairs. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "orange",
    "featured": false
  },
  {
    "id": "demo-f2-eva-ayllon-raices-del-peru",
    "slug": "eva-ayllon-raices-del-peru",
    "code": "AFR-DEMO-26-15",
    "title": "Eva Ayllón — Raíces del Perú",
    "kicker": "La memoria tiene voz.",
    "artist": "Eva Ayllón",
    "genre": "cultura",
    "tags": [
      "Música criolla",
      "CULTURAL",
      "DEMO"
    ],
    "city": "Lima",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Lima",
    "address": "Ubicación ficticia de demostración — Lima",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-02-12T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "La escucha cercana y la guitarra criolla inspiran una propuesta cultural de papel y cuerdas.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Eva Ayllón",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 100,
        "status": "available",
        "remaining": 69
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 140,
        "status": "available",
        "remaining": 31
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 170,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "CULTURAL · DEMO",
    "acoustic": "Música criolla · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/eva-ayllon-raices-del-peru-wide.svg",
      "poster": "/img/events/eva-ayllon-raices-del-peru-poster.svg",
      "alt": "Arte editorial DEMO original para Eva Ayllón: strings. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "cream",
    "featured": false
  },
  {
    "id": "demo-f2-pelo-dambrosio-sonidos-andinos",
    "slug": "pelo-dambrosio-sonidos-andinos",
    "code": "AFR-DEMO-26-16",
    "title": "Pelo D'Ambrosio — Sonidos Andinos",
    "kicker": "Canciones que cruzan montañas.",
    "artist": "Pelo D'Ambrosio",
    "genre": "cultura",
    "tags": [
      "Andino",
      "REGIONAL",
      "DEMO"
    ],
    "city": "Huancayo",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Huancayo",
    "address": "Ubicación ficticia de demostración — Huancayo",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-02-19T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Paisajes y canción andina dialogan en este encuentro regional de demostración.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Pelo D'Ambrosio",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 55,
        "status": "available",
        "remaining": 70
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 95,
        "status": "available",
        "remaining": 32
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 125,
        "status": "sold_out",
        "remaining": 0
      }
    ],
    "editorialTag": "REGIONAL · DEMO",
    "acoustic": "Andino · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/pelo-dambrosio-sonidos-andinos-wide.svg",
      "poster": "/img/events/pelo-dambrosio-sonidos-andinos-poster.svg",
      "alt": "Arte editorial DEMO original para Pelo D'Ambrosio: ridge. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "amber",
    "featured": false
  },
  {
    "id": "demo-f2-damaris-encuentro-andino",
    "slug": "damaris-encuentro-andino",
    "code": "AFR-DEMO-26-17",
    "title": "Damaris — Encuentro Andino",
    "kicker": "La raíz encuentra otro camino.",
    "artist": "Damaris",
    "genre": "cultura",
    "tags": [
      "Fusión andina",
      "CULTURAL",
      "DEMO"
    ],
    "city": "Ayacucho",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Ayacucho",
    "address": "Ubicación ficticia de demostración — Ayacucho",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-02-20T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Una propuesta de fusión andina imaginada entre tramas, voz y color contenido.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Damaris",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 50,
        "status": "available",
        "remaining": 71
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 90,
        "status": "available",
        "remaining": 33
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 120,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "CULTURAL · DEMO",
    "acoustic": "Fusión andina · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/damaris-encuentro-andino-wide.svg",
      "poster": "/img/events/damaris-encuentro-andino-poster.svg",
      "alt": "Arte editorial DEMO original para Damaris: weave. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "magenta",
    "featured": false
  },
  {
    "id": "demo-f2-los-mirlos-psicodelia-amazonica",
    "slug": "los-mirlos-psicodelia-amazonica",
    "code": "AFR-DEMO-26-18",
    "title": "Los Mirlos — Psicodelia Amazónica",
    "kicker": "La selva suena eléctrica.",
    "artist": "Los Mirlos",
    "genre": "cumbia-chicha",
    "tags": [
      "Cumbia amazónica",
      "REGIONAL",
      "DEMO"
    ],
    "city": "Iquitos",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Iquitos",
    "address": "Ubicación ficticia de demostración — Iquitos",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-02-27T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Guitarra psicodélica y paisaje amazónico se encuentran en una ilustración de follaje original.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Los Mirlos",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 65,
        "status": "available",
        "remaining": 72
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 105,
        "status": "available",
        "remaining": 34
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 135,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "REGIONAL · DEMO",
    "acoustic": "Cumbia amazónica · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/los-mirlos-psicodelia-amazonica-wide.svg",
      "poster": "/img/events/los-mirlos-psicodelia-amazonica-poster.svg",
      "alt": "Arte editorial DEMO original para Los Mirlos: leaves. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "lime",
    "featured": false
  },
  {
    "id": "demo-f2-mar-de-copas-rock-peruano",
    "slug": "mar-de-copas-rock-peruano",
    "code": "AFR-DEMO-26-19",
    "title": "Mar de Copas — Rock Peruano",
    "kicker": "Guitarras para quedarse un rato.",
    "artist": "Mar de Copas",
    "genre": "rock-indie",
    "tags": [
      "Rock",
      "NACIONAL",
      "DEMO"
    ],
    "city": "Arequipa",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Arequipa",
    "address": "Ubicación ficticia de demostración — Arequipa",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-03-05T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Rock peruano imaginado entre lluvia, paisaje costero y una luz de final de tarde.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Mar de Copas",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 80,
        "status": "few",
        "remaining": 8
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 120,
        "status": "available",
        "remaining": 35
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 150,
        "status": "available",
        "remaining": 25
      }
    ],
    "editorialTag": "NACIONAL · DEMO",
    "acoustic": "Rock · propuesta de escucha DEMO",
    "sale": "ultimos",
    "saleLabel": "ÚLTIMAS · DEMO",
    "image": {
      "photo": "/img/events/mar-de-copas-rock-peruano-wide.svg",
      "poster": "/img/events/mar-de-copas-rock-peruano-poster.svg",
      "alt": "Arte editorial DEMO original para Mar de Copas: rain. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "blue",
    "featured": false
  },
  {
    "id": "demo-f2-festival-bandas-ayacuchanas",
    "slug": "festival-bandas-ayacuchanas",
    "code": "AFR-DEMO-26-20",
    "title": "Festival de Bandas Ayacuchanas",
    "kicker": "Una ciudad. Muchas formas de sonar.",
    "artist": "Festival de Bandas Ayacuchanas",
    "genre": "festivales",
    "tags": [
      "Multigénero",
      "REGIONAL",
      "DEMO"
    ],
    "city": "Ayacucho",
    "district": "Zona DEMO",
    "venue": "Escenario DEMO — Ayacucho",
    "address": "Ubicación ficticia de demostración — Ayacucho",
    "coordinates": "Sin coordenadas de un recinto real · DEMO",
    "startsAt": "2027-03-12T20:00:00-05:00",
    "doors": "Puertas DEMO 19:00",
    "ageRule": "Referencia DEMO: mayores de 18 años.",
    "description": [
      "Un encuentro colectivo ficticio para explorar la diversidad musical ayacuchana, sin bandas confirmadas.",
      "DEMO · Evento ficticio; sin venta oficial. Artistas reales usados como referencia académica: no existe concierto confirmado, patrocinio ni asociación con AFORO. Fechas, recintos, precios y disponibilidad son simulados."
    ],
    "lineup": [
      {
        "name": "Programación DEMO por definir",
        "time": "20:00 DEMO",
        "headliner": true
      }
    ],
    "tiers": [
      {
        "id": "general",
        "name": "General DEMO",
        "note": "Acceso simulado, sin reserva real",
        "price": 35,
        "status": "available",
        "remaining": 54
      },
      {
        "id": "preferente",
        "name": "Preferente DEMO",
        "note": "Sector ficticio, sin numeración real",
        "price": 75,
        "status": "available",
        "remaining": 36
      },
      {
        "id": "panoramica",
        "name": "Panorámica DEMO",
        "note": "Disponibilidad de ejemplo",
        "price": 105,
        "status": "sold_out",
        "remaining": 0
      }
    ],
    "editorialTag": "REGIONAL · DEMO",
    "acoustic": "Multigénero · propuesta de escucha DEMO",
    "sale": "general",
    "saleLabel": "SIMULACIÓN · DEMO",
    "image": {
      "photo": "/img/events/festival-bandas-ayacuchanas-wide.svg",
      "poster": "/img/events/festival-bandas-ayacuchanas-poster.svg",
      "alt": "Arte editorial DEMO original para Festival de Bandas Ayacuchanas: collage. No es material oficial.",
      "position": "50% 50%"
    },
    "accent": "teal",
    "featured": false
  }
];

export const EVENTS: AforoEvent[] = DEMO_EVENTS.map((event) => {
  const photography = EVENT_PHOTOGRAPHY[event.slug];
  return photography ? { ...event, image: { ...event.image, photography } } : event;
});

export const HERO_IMAGE = {
  src: '/img/hero-pulso.webp',
  alt: 'Multitud a contraluz bajo haces de luz naranja en un festival',
};

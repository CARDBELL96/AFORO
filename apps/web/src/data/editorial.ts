import { EVENTS, type Accent, type GenreId } from './events';
import { dayParts, formatTime } from '../lib/format';

export interface EditorialCategory {
  id: GenreId;
  index: string;
  title: string;
  subtitle: string;
  sonicDescriptor: string;
  gridSpanClass: 'span-7' | 'span-5' | 'span-4' | 'span-8';
  image: { photo: string; poster: string; alt: string };
  accent: Accent;
  featuredArtistsSample: string[];
}

export interface PeruCityScene {
  city: string;
  regionCode: string;
  coordinates: string;
  altitude: string;
  headline: string;
  culturalPerspective: string;
  keyVenues: string[];
  sonicIdentity: string[];
  image: { photo: string; poster: string; alt: string };
  accent: Accent;
}

export interface DemoUserTicket {
  ticketId: string;
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  artist: string;
  city: string;
  venue: string;
  dateFormatted: string;
  doorsTime: string;
  zoneName: string;
  seatOrAccess: string;
  holderName: string;
  pricePaid: number;
  status: 'ACTIVA_DEMO' | 'USADA_DEMO';
  pulseHash: string;
  createdAt: string;
}

export const EDITORIAL_CATEGORIES: EditorialCategory[] = [
  {
    id: 'electronica',
    index: '01',
    title: 'Electrónica & pulso nocturno',
    subtitle: 'Bajo profundo, láseres de altura y sesiones 360° donde la percusión afroperuana y los sintetizadores colisionan.',
    sonicDescriptor: 'MODULAR · TECHNO DE ALTURA · SISTEMA 360°',
    gridSpanClass: 'span-7',
    image: EVENTS[7]!.image,
    accent: 'orange',
    featuredArtistsSample: ['RÜFÜS DU SOL', 'Martin Garrix'],
  },
  {
    id: 'rock-indie',
    index: '02',
    title: 'Rock & Indie',
    subtitle: 'Shoegaze limeño, post-punk del sur andino, guitarras al límite de saturación y salas íntimas.',
    sonicDescriptor: 'DISTORSIÓN · REVERB · SELLOS INDEPENDIENTES',
    gridSpanClass: 'span-5',
    image: EVENTS[0]!.image,
    accent: 'blue',
    featuredArtistsSample: ['The 1975', 'Cigarettes After Sex', 'Mustard Service'],
  },
  {
    id: 'cumbia-chicha',
    index: '03',
    title: 'Cumbia & Chicha',
    subtitle: 'Psicodelia amazónica, chicha con enchufe, órgano Farfisa en loop y timbales hasta el amanecer.',
    sonicDescriptor: 'GUITARRA PSICODÉLICA · TIMBAL · TROPICALISMO FUTURISTA',
    gridSpanClass: 'span-4',
    image: EVENTS[17]!.image,
    accent: 'lime',
    featuredArtistsSample: ['Grupo 5', 'Corazón Serrano', 'Los Mirlos'],
  },
  {
    id: 'urbana',
    index: '04',
    title: 'Música urbana & Cypher',
    subtitle: 'Barras crudas, beats de club, R&B nocturno y los colectivos que redefinen el galpón y la calle.',
    sonicDescriptor: '808 SUB-BASS · CYPHER EN VIVO · CALDERA 360°',
    gridSpanClass: 'span-4',
    image: EVENTS[5]!.image,
    accent: 'magenta',
    featuredArtistsSample: ['Bad Bunny', 'Feid'],
  },
  {
    id: 'festivales',
    index: '05',
    title: 'Festivales',
    subtitle: 'Múltiples escenarios de sol a madrugada entre los acantilados de la costa, el norte y los Andes.',
    sonicDescriptor: 'MULTIESCENARIO · EXPERIENCIA DE JORNADA COMPLETA',
    gridSpanClass: 'span-4',
    image: EVENTS[19]!.image,
    accent: 'teal',
    featuredArtistsSample: ['Festival de Bandas Ayacuchanas'],
  },
  {
    id: 'cultura',
    index: '06',
    title: 'Carnaval, Cultura & Raíz',
    subtitle: 'Comparsas en la calle, sesiones electroacústicas en casonas virreinales, cantos amazónicos y teatro sonoro.',
    sonicDescriptor: 'ARQUITECTURA VIVA · PATIOS HISTÓRICOS · AFORO ÍNTIMO',
    gridSpanClass: 'span-8',
    image: EVENTS[14]!.image,
    accent: 'amber',
    featuredArtistsSample: ['Pelo D’Ambrosio', 'Damaris', 'Eva Ayllón'],
  },
];

export const PERU_CITY_SCENES: PeruCityScene[] = [
  {
    city: 'Lima',
    regionCode: 'LIM · 01',
    coordinates: '12°02′S 77°01′W',
    altitude: '154 m s. n. m.',
    headline: 'Acantilado, galpón industrial y circuito nocturno.',
    culturalPerspective:
      'De las casonas republicanas del Centro Histórico a los domos frente al mar en Costa Verde y Barranco, la capital articula grandes aforos con sótanos de culto.',
    keyVenues: ['Escenario DEMO · Sin recinto confirmado'],
    sonicIdentity: ['Post-punk & Shoegaze', 'Electrónica 360° & Salsa dura', 'Fusión afroperuana contemporánea'],
    image: EVENTS[0]!.image,
    accent: 'orange',
  },
  {
    city: 'Arequipa',
    regionCode: 'AQP · 04',
    coordinates: '16°24′S 71°32′W',
    altitude: '2 335 m s. n. m.',
    headline: 'Sillar volcánico, guitarras densas y noches de teatro.',
    culturalPerspective:
      'Al pie del Misti, la escena arequipeña ha consolidado uno de los circuitos de rock alternativo, ruido subterráneo y música de cámara más exigentes y fieles del país.',
    keyVenues: ['Escenario DEMO · Sin recinto confirmado'],
    sonicIdentity: ['Indie rock volcánico & Shoegaze', 'Garage & Punk de sótano', 'Orquesta joven contemporánea'],
    image: EVENTS[1]!.image,
    accent: 'cream',
  },
  {
    city: 'Cusco',
    regionCode: 'CUS · 08',
    coordinates: '13°31′S 71°58′W',
    altitude: '3 399 m s. n. m.',
    headline: 'Electrónica andina, piedra viva y psicodelia de altura.',
    culturalPerspective:
      'Entre hangares industriales y el centro histórico, productores de downtempo, sound systems de altura y artistas visuales transforman los Andes en laboratorios acústicos.',
    keyVenues: ['Escenario DEMO · Sin recinto confirmado'],
    sonicIdentity: ['Downtempo & dub andino', 'Techno a 3 400 metros', 'Experiencias lumínicas'],
    image: EVENTS[7]!.image,
    accent: 'teal',
  },
  {
    city: 'Trujillo',
    regionCode: 'TRU · 13',
    coordinates: '08°06′S 79°01′W',
    altitude: '34 m s. n. m.',
    headline: 'Brisa norteña, chicha con enchufe y sesiones frente al mar.',
    culturalPerspective:
      'El eje entre el centro de Trujillo y la costa de Huanchaco impulsa festivales al atardecer frente a los caballitos de totora y noches de chicha eléctrica.',
    keyVenues: ['Escenario DEMO · Sin recinto confirmado'],
    sonicIdentity: ['Chicha eléctrica & Guitarra surf', 'Bronces tropicales & Funk costero', 'Sesiones sunset'],
    image: EVENTS[2]!.image,
    accent: 'lime',
  },
  {
    city: 'Ayacucho',
    regionCode: 'AYA · 05',
    coordinates: '13°09′S 74°13′W',
    altitude: '2 761 m s. n. m.',
    headline: 'Cuerdas contemporáneas, memoria viva y vanguardia serrana.',
    culturalPerspective:
      'Huamanga reinventa su herencia musical con cantautores bilingües (quechua-castellano), arpas procesadas y encuentros íntimos en patios de piedra coloniales.',
    keyVenues: ['Escenario DEMO · Sin recinto confirmado'],
    sonicIdentity: ['Canción andina contemporánea', 'Arpa & guitarra ayacuchana', 'Poesía sonora bilingüe'],
    image: EVENTS[3]!.image,
    accent: 'amber',
  },
];

/** Semillas F2 nuevas. Pases históricos persistidos conservan su instantánea original. */
export const INITIAL_DEMO_TICKETS: DemoUserTicket[] = [EVENTS[0]!, EVENTS[7]!].map((event, index) => {
  const dp = dayParts(event.startsAt);
  const tier = event.tiers[0]!;
  return {
    ticketId: `AFR-F2-DEMO-${index + 1}`,
    eventId: event.id, eventSlug: event.slug, eventTitle: event.title,
    artist: event.artist, city: event.city, venue: event.venue,
    dateFormatted: `${dp.weekday} ${dp.day} ${dp.month} · ${formatTime(event.startsAt)}`,
    doorsTime: event.doors, zoneName: tier.name,
    seatOrAccess: 'ACCESO SIMULADO · SIN VALIDEZ DE INGRESO',
    holderName: 'VALERIA MENDOZA · DEMO', pricePaid: tier.price,
    status: 'ACTIVA_DEMO', pulseHash: `DEMO-F2-${index + 1}`,
    createdAt: '2026-11-20',
  };
});

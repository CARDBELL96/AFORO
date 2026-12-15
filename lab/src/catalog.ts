import { covers, type Cover, type LabEvent } from './model.ts';
import { baseEvents } from './base-events.ts';

export const territories = [
  ['Amazonas', 'Chachapoyas', 'Bagua'], ['Áncash', 'Huaraz', 'Chimbote'], ['Apurímac', 'Abancay', 'Andahuaylas'],
  ['Arequipa', 'Arequipa', 'Camaná'], ['Ayacucho', 'Ayacucho', 'Huanta'], ['Cajamarca', 'Cajamarca', 'Jaén'],
  ['Callao', 'Callao'], ['Cusco', 'Cusco', 'Sicuani'], ['Huancavelica', 'Huancavelica', 'Pampas'],
  ['Huánuco', 'Huánuco', 'Tingo María'], ['Ica', 'Ica', 'Pisco'], ['Junín', 'Huancayo', 'Tarma'],
  ['La Libertad', 'Trujillo', 'Pacasmayo'], ['Lambayeque', 'Chiclayo', 'Lambayeque'],
  ['Lima', 'Lima', 'Huacho'], ['Loreto', 'Iquitos', 'Yurimaguas'], ['Madre de Dios', 'Puerto Maldonado', 'Iberia'],
  ['Moquegua', 'Moquegua', 'Ilo'], ['Pasco', 'Cerro de Pasco', 'Oxapampa'], ['Piura', 'Piura', 'Sullana'],
  ['Puno', 'Puno', 'Juliaca'], ['San Martín', 'Moyobamba', 'Tarapoto'], ['Tacna', 'Tacna', 'Tarata'],
  ['Tumbes', 'Tumbes', 'Zarumilla'], ['Ucayali', 'Pucallpa', 'Aguaytía'],
] as const;

export const categories = ['Concierto', 'Festival', 'Sesión', 'Encuentro'] as const;
export const catalogGenres = ['Indie', 'Electrónica', 'Cultural', 'Rock', 'Jazz', 'Fusión'] as const;
export const searchGenres = [...catalogGenres, 'Cumbia', 'Urbano', 'Multigénero'];
const names = ['Pulso', 'Ruido', 'Ritual', 'Eco', 'Horizonte', 'Trama', 'Circuito', 'Umbral'] as const;
const editions = ['de madrugada', 'bajo la luz', 'en movimiento', 'al aire', 'de barrio'] as const;
export const venueNames = ['Sala Umbral', 'Patio del Viento', 'Nave Andante', 'Casa del Eco'] as const;

export type CatalogEvent = LabEvent & {
  department: string; category: typeof categories[number]; price: number; distance: number | null; venueIndex: number | null; variant: number;
};

function generator(seed: number) {
  let state = seed >>> 0;
  return (limit: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * limit);
  };
}

export function generateCatalog(seed = 4180) {
  const next = generator(seed);
  return territories.flatMap(([department, ...places], territoryIndex) => Array.from({ length: 16 }, (_, index): CatalogEvent => {
    const city = places[index % places.length];
    const venueIndex = next(venueNames.length);
    const genre = catalogGenres[next(catalogGenres.length)];
    const day = new Date(Date.UTC(2026, 11, 5 + (index % 12) * 7 + next(2))).toISOString().slice(0, 10);
    return {
      id: `lab-${territoryIndex + 1}-${index + 1}`,
      title: `${names[next(names.length)]} ${editions[next(editions.length)]}`,
      genre, city, day, department, venueIndex,
      venue: venueNames[venueIndex], cover: covers[next(covers.length)] as Cover,
      performers: [`Colectivo ${venueNames[venueIndex].split(' ').at(-1)}`, `Ensamble ${city}`],
      story: `Una fecha experimental de ${genre.toLocaleLowerCase('es')} en ${city}, con una selección ficticia de proyectos locales.`,
      category: categories[next(categories.length)], price: 15 + next(24) * 5, distance: 1 + venueIndex * 3,
      variant: next(4),
    };
  }));
}

export function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim().replace(/\s+/g, ' ');
}

export const catalog = generateCatalog().sort((a, b) => a.day.localeCompare(b.day));
export const discoveryCatalog = [...baseEvents, ...catalog].sort((a, b) => a.day.localeCompare(b.day));
const searchIndex = new Map(discoveryCatalog.map(event => [event.id, normalize(
  [event.title, event.city, event.department, event.genre, event.venue, event.category, ...event.performers].join(' '),
)]));
export type Filters = { query: string; department: string; city: string; genre: string; category: string; from: string; to: string; price: string; distance: string };
export const emptyFilters: Filters = { query: '', department: '', city: '', genre: '', category: '', from: '', to: '', price: '', distance: '' };
export const pageSize = 12;

export function searchCatalog(filters: Filters) {
  const words = normalize(filters.query).split(' ').filter(Boolean);
  return discoveryCatalog.filter(event =>
    (!filters.department || event.department === filters.department) && (!filters.city || event.city === filters.city) &&
    (!filters.genre || event.genre === filters.genre) && (!filters.category || event.category === filters.category) &&
    (!filters.from || event.day >= filters.from) && (!filters.to || event.day <= filters.to) &&
    (!filters.price || event.price <= Number(filters.price)) && (!filters.distance || (event.distance !== null && event.distance <= Number(filters.distance))) &&
    words.every(word => searchIndex.get(event.id)?.includes(word)));
}

const suggestionIndex = [...new Set([...territories.flat(), ...searchGenres, ...categories, ...discoveryCatalog.map(event => event.title)])]
  .map(label => ({ label, normalized: normalize(label) }));
export function suggestions(query: string) {
  const term = normalize(query);
  if (!term) return ['Ayacucho', 'Electrónica', 'Festival', 'Cusco'];
  return suggestionIndex.filter(item => item.normalized.includes(term))
    .sort((a, b) => Number(b.normalized.startsWith(term)) - Number(a.normalized.startsWith(term)))
    .slice(0, 6).map(item => item.label);
}

export function weekendRange(today: string) {
  const start = new Date(today + 'T00:00:00Z');
  const day = start.getUTCDay();
  const from = day === 0 ? -1 : 6 - day;
  const dayAt = (offset: number) => new Date(start.valueOf() + offset * 86400000).toISOString().slice(0, 10);
  return { from: dayAt(from), to: dayAt(from + 1) };
}

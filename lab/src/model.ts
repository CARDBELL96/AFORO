export const covers = ['pulse', 'indie', 'signal', 'local', 'culture', 'club'] as const;
export type Cover = typeof covers[number];
export const templates = ['cinematic-stage', 'underground-club', 'festival-chronicle', 'editorial-poster'] as const;
export type Template = typeof templates[number];
export type Intensity = 'none' | 'subtle' | 'expressive';
export type Section = 'story' | 'lineup' | 'venue' | 'tickets';
export interface EventExperienceV1 {
  schemaVersion: 1;
  template: Template;
  palette: { background: string; accent: string };
  typography: 'condensed' | 'serif' | 'system' | 'mono';
  composition: { sectionOrder: readonly Section[] };
  media: { cover: Cover; treatment?: 'natural' | 'monochrome' | 'contrast' };
  lineup?: 'list' | 'timeline' | 'spotlight';
  motion: { intensity: Intensity };
  ticketIdentity: { style: 'minimal-dark' | 'collector-foil' | 'festival-pass' };
}

export const events = [
  { id: 'atlas-nocturno', title: 'Atlas nocturno', genre: 'Indie', city: 'Ayacucho', day: '2027-02-12', venue: 'Sala Umbral', cover: 'indie', performers: ['Luz de Fuga', 'Las Horas'], story: 'Una sala pequeña, guitarras en penumbra y canciones para escuchar cerca. Una noche que empieza en susurro y termina con el público al frente.' },
  { id: 'frecuencia-cero', title: 'Frecuencia cero', genre: 'Electrónica', city: 'Lima', day: '2027-02-20', venue: 'Nave Cero', cover: 'signal', performers: ['Vector Sombra', 'Nébula 04'], story: 'Una sesión de ritmos quebrados, luz y sintetizadores. El espacio cambia con cada set y el público decide cómo recorrerlo.' },
  { id: 'tierra-viva', title: 'Tierra viva', genre: 'Cultural', city: 'Ayacucho', day: '2027-02-27', venue: 'Patio del Viento', cover: 'local', performers: ['Las Voces del Patio', 'Conjunto Wari'], story: 'Una tarde de encuentros entre memoria y creación contemporánea. Bandas, voces y percusión comparten un patio abierto a la ciudad.' },
  { id: 'patio-electrico', title: 'Patio eléctrico', genre: 'Electrónica', city: 'Ayacucho', day: '2027-03-06', venue: 'Patio del Viento', cover: 'club', performers: ['Línea 44'], story: 'Un encuentro de proyectos locales alrededor del pulso y la experimentación.' },
  { id: 'rio-adentro', title: 'Río adentro', genre: 'Cultural', city: 'Cusco', day: '2027-03-13', venue: 'Casa del Río', cover: 'culture', performers: ['Orquesta del Río'], story: 'Una jornada de exploración musical entre cuerdas, percusión y conversación.' },
  { id: 'ultimo-reflejo', title: 'Último reflejo', genre: 'Indie', city: 'Lima', day: '2027-03-20', venue: 'Nave Cero', cover: 'pulse', performers: ['Último Reflejo'], story: 'Un cierre de temporada entre guitarras y luces bajas.' },
] as const;
export type LabEvent = { readonly id: string; readonly title: string; readonly genre: string; readonly city: string;
  readonly day: string; readonly venue: string; readonly cover: Cover; readonly performers: readonly string[]; readonly story: string };
export const cities = ['Ayacucho', 'Lima', 'Cusco'] as const;
export const genres = ['Indie', 'Electrónica', 'Cultural'] as const;
export const sectionLabels: Record<Section, string> = { story: 'La experiencia', lineup: 'Artistas', venue: 'Recinto', tickets: 'Entrada digital' };

export function filterEvents(city: string, genre: string, since = '') {
  return events.filter(event => (!city || event.city === city) && (!genre || event.genre === genre) && (!since || event.day >= since));
}

export function initialExperience(event: LabEvent): EventExperienceV1 {
  const editorial: Partial<Record<string, Pick<EventExperienceV1, 'template' | 'typography' | 'palette' | 'composition' | 'lineup'>>> = {
    Rock: { template: 'editorial-poster', typography: 'condensed', palette: { background: '#210f16', accent: '#ff9781' }, composition: { sectionOrder: ['lineup', 'venue', 'story', 'tickets'] }, lineup: 'list' },
    Jazz: { template: 'editorial-poster', typography: 'serif', palette: { background: '#f6e9cf', accent: '#73372e' }, composition: { sectionOrder: ['story', 'venue', 'lineup', 'tickets'] }, lineup: 'spotlight' },
    Urbano: { template: 'editorial-poster', typography: 'mono', palette: { background: '#191128', accent: '#ffd26d' }, composition: { sectionOrder: ['lineup', 'tickets', 'story', 'venue'] }, lineup: 'timeline' },
  };
  const direction = editorial[event.genre];
  if (direction) return {
    schemaVersion: 1, ...direction,
    media: { cover: event.cover, treatment: event.genre === 'Jazz' ? 'monochrome' : 'contrast' },
    motion: { intensity: 'subtle' },
    ticketIdentity: { style: event.genre === 'Jazz' ? 'minimal-dark' : 'collector-foil' },
  };
  const indie = event.genre === 'Indie';
  const cultural = event.genre === 'Cultural';
  return {
    schemaVersion: 1,
    template: indie ? 'cinematic-stage' : cultural ? 'festival-chronicle' : 'underground-club',
    palette: cultural ? { background: '#f3ead8', accent: '#862d21' } : { background: '#141419', accent: indie ? '#eae7e0' : '#d5ff55' },
    typography: cultural ? 'serif' : 'condensed',
    composition: { sectionOrder: cultural ? ['venue', 'story', 'lineup', 'tickets'] : indie ? ['story', 'lineup', 'venue', 'tickets'] : ['lineup', 'story', 'tickets', 'venue'] },
    media: { cover: event.cover },
    lineup: indie ? 'list' : cultural ? 'spotlight' : 'timeline',
    motion: { intensity: 'subtle' },
    ticketIdentity: { style: cultural ? 'festival-pass' : indie ? 'minimal-dark' : 'collector-foil' },
  };
}

export function safeColor(hex: string, fallback: string) {
  return /^#[0-9a-f]{6}$/i.test(hex) ? hex : fallback;
}

function luminance(hex: string) {
  const rgb = safeColor(hex, '#101114').slice(1).match(/../g)!.map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

export function contrast(first: string, second: string) {
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function readableInk(background: string) {
  return contrast(background, '#000000') >= contrast(background, '#ffffff') ? '#000000' : '#ffffff';
}

export function moveSection(order: readonly Section[], index: number, offset: number) {
  const next = [...order];
  const target = index + offset;
  if (index >= 0 && index < next.length && target >= 0 && target < next.length) {
    [next[index], next[target]] = [next[target], next[index]];
  }
  return next;
}

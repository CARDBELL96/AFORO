// Motor declarativo de 6 identidades visuales para AFORO Web 1.2 (Creative Refinement).
// Compatible con EventExperienceV1 (Spec Kit 018) · Sin CSS, HTML ni JS arbitrario.
// Uso acotado estrictamente a afiches, fichas individuales de evento y entradas coleccionables.
import type { AforoEvent, GenreId } from '../data/events.ts';

export type ExperienceIdentity = 'indie' | 'electro' | 'underground' | 'raiz' | 'jazz' | 'urbano';

export interface ExperienceTheme {
  identity: ExperienceIdentity;
  label: string;
  accent: string;
  accentSecondary: string;
  accentInk: string;
  deep: string;
  surface: string;
  seal: string;
  manifesto: string;
  palette: readonly [string, string, string, string];
}

const THEMES: Record<ExperienceIdentity, ExperienceTheme> = {
  indie: {
    identity: 'indie',
    label: 'Indie · Editorial Analógico',
    accent: '#F1E6CF',
    accentSecondary: '#B86B43',
    accentInk: '#171614',
    deep: '#141311',
    surface: '#211E1A',
    seal: 'EDICIÓN INDIE · DEMO',
    manifesto: 'PAPEL CÁLIDO · REVERBERACIÓN · CERCANÍA',
    palette: ['#F1E6CF', '#B86B43', '#5E5448', '#171614'],
  },
  electro: {
    identity: 'electro',
    label: 'Electrónica · Luz & Frecuencia',
    accent: '#9D5CFF',
    accentSecondary: '#2DE2E6',
    accentInk: '#0A0816',
    deep: '#0B0A1A',
    surface: '#14122B',
    seal: 'PASE FRECUENCIA · DEMO',
    manifesto: 'LUZ VOLUMÉTRICA · PULSO NOCTURNO',
    palette: ['#0B0A1A', '#9D5CFF', '#2DE2E6', '#E6EDF7'],
  },
  underground: {
    identity: 'underground',
    label: 'Rock / Underground · Ruido & Zine',
    accent: '#D92B3A',
    accentSecondary: '#F4F0E8',
    accentInk: '#FFFFFF',
    deep: '#101012',
    surface: '#1B1A1D',
    seal: 'ACCESO SÓTANO · DEMO',
    manifesto: 'ENERGÍA CRUDA · DISTORSIÓN CON DISCIPLINA',
    palette: ['#101012', '#D92B3A', '#F4F0E8', '#5B5B60'],
  },
  raiz: {
    identity: 'raiz',
    label: 'Cultura Peruana · Color & Territorio',
    accent: '#E6B84C',
    accentSecondary: '#C85A32',
    accentInk: '#1A0D07',
    deep: '#18100C',
    surface: '#241812',
    seal: 'PASE CULTURAL · DEMO',
    manifesto: 'MEMORIA VIVA · TERRITORIO Y COMPÁS',
    palette: ['#C85A32', '#E6B84C', '#1E6B5B', '#F3E3C2'],
  },
  jazz: {
    identity: 'jazz',
    label: 'Jazz & Autor · Programa de Sala',
    accent: '#C9A46B',
    accentSecondary: '#F4EFE4',
    accentInk: '#0E1A2B',
    deep: '#0E1A2B',
    surface: '#16253A',
    seal: 'MESA DE SALA · DEMO',
    manifesto: 'IMPROVISACIÓN · MADERA · ESCUCHA ATENTA',
    palette: ['#0E1A2B', '#C9A46B', '#F4EFE4', '#4A2B26'],
  },
  urbano: {
    identity: 'urbano',
    label: 'Urbano · Cromo & Calle',
    accent: '#FF6238',
    accentSecondary: '#D8F36A',
    accentInk: '#101114',
    deep: '#121214',
    surface: '#1D1E22',
    seal: 'CREW PASS · DEMO',
    manifesto: 'ASFALTO · CROMO · PULSO URBANO',
    palette: ['#121214', '#FF6238', '#C5D0DC', '#D8F36A'],
  },
};

export function resolveEventIdentity(event: Pick<AforoEvent, 'slug' | 'genre' | 'tags' | 'title'>): ExperienceIdentity {
  const hay = `${event.slug} ${event.title} ${event.tags.join(' ')}`.toLowerCase();
  if (hay.includes('jazz') || hay.includes('autor') || hay.includes('acustic') || hay.includes('mon-laferte')) return 'jazz';
  if (hay.includes('riot') || hay.includes('punk') || hay.includes('underground') || hay.includes('mar-de-copas') || hay.includes('rock')) return 'underground';
  const byGenre: Record<GenreId, ExperienceIdentity> = {
    electronica: 'electro',
    'rock-indie': 'indie',
    cultura: 'raiz',
    'cumbia-chicha': 'raiz',
    festivales: 'raiz',
    urbana: 'urbano',
    fiestas: 'urbano',
    folclore: 'raiz',
    'metal-punk': 'underground',
    'jazz-acustica': 'jazz',
  };
  return byGenre[event.genre] ?? 'indie';
}

export function getExperienceTheme(event: Pick<AforoEvent, 'slug' | 'genre' | 'tags' | 'title'>): ExperienceTheme {
  return THEMES[resolveEventIdentity(event)];
}

export const ALL_EXPERIENCE_IDENTITIES: ExperienceTheme[] = Object.values(THEMES);

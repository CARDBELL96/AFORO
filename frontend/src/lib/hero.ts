import type { AforoEvent } from '../data/events';
import { effectiveEnd } from './format';

export const DEMO_REFERENCE_DATE = '2026-10-20T18:00:00-05:00';

/** El repositorio actual no expone publicación ni prioridad editorial numérica. */
export function selectFeaturedEvent(events: readonly AforoEvent[], now: Date): AforoEvent | undefined {
  const reference = now.getTime();
  if (!Number.isFinite(reference)) return undefined;

  return events
    .filter((event) => {
      const start = new Date(event.startsAt).getTime();
      const end = effectiveEnd(event).getTime();
      return event.featured === true && Number.isFinite(start) && Number.isFinite(end) && end >= start && end >= reference;
    })
    .sort((a, b) => {
      const byStart = new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
      if (byStart) return byStart;
      const aKey = `${a.id}/${a.slug}`, bKey = `${b.id}/${b.slug}`;
      return aKey < bKey ? -1 : aKey > bKey ? 1 : 0;
    })[0];
}

export interface HeroPalette {
  readonly accent: string;
  readonly secondary: string;
  readonly ambient: string;
  readonly onAccent: string;
}

const BRAND_PALETTE: HeroPalette = Object.freeze({
  accent: '#ff5538', secondary: '#d8f36a', ambient: '#41211d', onAccent: '#101114',
});

/** Coral de las luces cálidas y ciruela/violeta del escenario de Pulso Pacífico. */
const PULSO_PALETTE: HeroPalette = Object.freeze({
  accent: '#ff7956', secondary: '#e4cbff', ambient: '#67203f', onAccent: '#101114',
});

const THE_1975_PALETTE: HeroPalette = Object.freeze({
  accent: '#e8e4dc', secondary: '#d5e0e7', ambient: '#202b32', onAccent: '#101114',
});

export function getHeroPalette(slug?: string): HeroPalette {
  if (slug === 'the-1975-aforo-sessions') return THE_1975_PALETTE;
  return slug === 'pulso-pacifico' ? PULSO_PALETTE : BRAND_PALETTE;
}

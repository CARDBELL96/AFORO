// Repositorio de datos aislado para AFORO Web 1.1 — Evolution Lab.
// Devuelve los 20 eventos originales de AFORO Web 1.0 + 400 eventos sintéticos nacionales = 420 eventos DEMO.
import type { AforoEvent } from './events';
import { buildWeb11Catalog } from './web11-catalog';

export const SIMULATED_LATENCY_MS = 350;

export function initialCatalog(search: string): AforoEvent[] | undefined {
  if (new URLSearchParams(search).get('simular') !== 'error') return buildWeb11Catalog();
}

export interface FetchOptions {
  simulate?: 'error' | null;
}

export async function fetchEvents(opts: FetchOptions = {}): Promise<AforoEvent[]> {
  if (opts.simulate === 'error') {
    await new Promise((resolve) => setTimeout(resolve, SIMULATED_LATENCY_MS));
    throw new Error('Error simulado al cargar los eventos del laboratorio');
  }
  return buildWeb11Catalog();
}

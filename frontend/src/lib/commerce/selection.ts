import type { CartLine } from '../cart';
import { formatPrice } from '../format';
import { coreRequest } from './core-client';

export interface PricedSelection { line: CartLine; unitCents: number }

export async function confirmSelection({ line, unitCents }: PricedSelection): Promise<number | null> {
  const { unitCents: current } = await coreRequest<{unitCents:number}>('/reservations/quote', {
    eventId:line.eventId, sectorId:line.tierId, quantity:line.qty,
  });
  if (current !== unitCents && !window.confirm(
    'El precio cambió de '+formatPrice(unitCents/100)+' a '+formatPrice(current/100)+
    ' por entrada. ¿Deseas continuar con este importe?',
  )) return null;
  return current;
}

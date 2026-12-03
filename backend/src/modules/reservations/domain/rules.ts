import { conflict, BusinessError } from '../../../shared';

export const QUOTA = 4;
export const TTL_SECONDS = 600;
export function assertQuantity(quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > QUOTA)
    throw new BusinessError(400, 'INVALID_QUANTITY', 'Selecciona entre una y cuatro entradas.');
}
export function assertAvailability(capacity: number, sold: number, held: number, owned: number, quantity: number) {
  assertQuantity(quantity);
  if (owned + quantity > QUOTA) throw conflict('QUOTA_EXCEEDED', 'Límite de cuatro entradas por comprador y evento.');
  if (capacity - sold - held < quantity) throw conflict('SECTOR_CAPACITY_EXCEEDED', 'Aforo insuficiente.');
}

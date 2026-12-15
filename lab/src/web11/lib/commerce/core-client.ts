// Adaptador blindado para AFORO Web 1.1 — Evolution Lab.
// Garantiza aislamiento absoluto: 0 llamadas a API Core, 0 Mercado Pago, 0 Resend, 100 % DEMO local.
export const coreEnabled = false;
export const identityEnabled = false;
export const unverifiedBuyerMode = false;

export function apiOrigin(): string {
  return '';
}

export class CoreError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export async function coreRequest<T>(_path: string, _data?: unknown, _token?: string, _key?: string): Promise<T> {
  throw new CoreError(
    'LAB_ISOLATED',
    'AFORO Web 1.1 opera en modo DEMO aislado dentro del laboratorio. No realiza solicitudes a producción.',
  );
}

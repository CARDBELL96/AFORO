export interface ExpectedSandboxOrder {
  providerOrderId: string;
  externalReference: string;
  sellerId: string;
  totalCents: number;
}

function parseCents(amount: unknown): number | undefined {
  if (typeof amount !== 'string' || !/^\d{1,12}\.\d{2}$/.test(amount)) return;
  return Number(amount.replace('.', ''));
}

/** Accepts only an authenticated Orders API response with the expected sandbox settlement. */
export function isMercadoPagoSandboxSettlement(
  response: Record<string, unknown>,
  expected: ExpectedSandboxOrder,
): boolean {
  return /^ORDTST[A-Z0-9]+$/.test(expected.providerOrderId)
    && Number.isSafeInteger(expected.totalCents)
    && expected.totalCents > 0
    && response.id === expected.providerOrderId
    && response.external_reference === expected.externalReference
    && response.user_id === expected.sellerId
    && response.country_code === 'PER'
    && response.currency === 'PEN'
    && response.type === 'online'
    && response.status === 'processed'
    && response.status_detail === 'accredited'
    && parseCents(response.total_amount) === expected.totalCents
    && parseCents(response.total_paid_amount) === expected.totalCents;
}

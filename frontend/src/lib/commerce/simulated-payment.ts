export type SimulatedMethod = 'card' | 'yape' | 'plin';

export interface SimulatedPaymentDraft {
  method: SimulatedMethod;
  cardNumber: string;
  cardHolder: string;
  cardExpiry: string;
  cardCvv: string;
  walletPhone: string;
  walletCode: string;
}

export interface ValidationErrors {
  cardNumber?: string;
  cardHolder?: string;
  cardExpiry?: string;
  cardCvv?: string;
  walletPhone?: string;
  walletCode?: string;
}

export const EMPTY_PAYMENT_DRAFT: SimulatedPaymentDraft = {
  method: 'card',
  cardNumber: '',
  cardHolder: '',
  cardExpiry: '',
  cardCvv: '',
  walletPhone: '',
  walletCode: '',
};

export function digitsOnly(value: string): string {
  return value.replace(/\D+/g, '');
}

export function formatCardNumber(value: string): string {
  const digits = digitsOnly(value).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatCardExpiry(value: string): string {
  const digits = digitsOnly(value).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

/**
 * Valida únicamente reglas de formato interno para pago simulado académico.
 * No aplica Luhn ni verifica autenticidad bancaria.
 */
export function validateSimulatedPayment(
  draft: SimulatedPaymentDraft,
  now: Date = new Date(),
): ValidationErrors {
  const errors: ValidationErrors = {};

  if (draft.method === 'card') {
    const number = digitsOnly(draft.cardNumber);
    if (number.length !== 16) {
      errors.cardNumber = 'Ingresa exactamente 16 dígitos numéricos ficticios.';
    }
    const holder = draft.cardHolder.trim();
    if (holder.length < 2) {
      errors.cardHolder = 'Ingresa el nombre del titular ficticio.';
    }
    const expiryMatch = /^(\d{2})\/(\d{2})$/.exec(draft.cardExpiry.trim());
    if (!expiryMatch) {
      errors.cardExpiry = 'Usa el formato MM/AA (ej. 12/28).';
    } else {
      const month = Number(expiryMatch[1]);
      const year = 2000 + Number(expiryMatch[2]);
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      if (month < 1 || month > 12) {
        errors.cardExpiry = 'El mes debe estar entre 01 y 12.';
      } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
        errors.cardExpiry = 'La fecha de vencimiento debe estar vigente.';
      }
    }
    const cvv = digitsOnly(draft.cardCvv);
    if (cvv.length !== 3) {
      errors.cardCvv = 'Ingresa exactamente 3 dígitos.';
    }
    return errors;
  }

  const phone = digitsOnly(draft.walletPhone);
  if (phone.length !== 9) {
    errors.walletPhone = 'Ingresa un número de celular ficticio de 9 dígitos.';
  }
  const code = digitsOnly(draft.walletCode);
  if (code.length !== 6) {
    errors.walletCode = 'Ingresa un código de operación simulado de 6 dígitos.';
  }
  return errors;
}

export function hasValidationErrors(errors: ValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

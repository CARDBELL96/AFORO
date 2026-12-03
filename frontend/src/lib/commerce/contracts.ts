import type { DemoUserTicket } from '../../data/editorial';
import type { EventImage, AforoEvent } from '../../data/events';
import type { CartLine } from '../cart';

export type PaymentMethod = 'card' | 'yape' | 'plin';
export type PaymentScenario = 'approved' | 'rejected' | 'pending' | 'expired';
export type PaymentStatus = 'pending' | 'processing' | 'approved' | 'rejected' | 'expired';
export interface WalletTicket extends DemoUserTicket {
  orderId?: string;
  startsAt?: string;
  image?: EventImage;
  demoToken?: string;
}
export interface PurchaseLine extends CartLine {
  eventSlug: string; eventTitle: string; artist: string; city: string; venue: string;
  startsAt: string; doors: string; tierName: string; unitPriceCents: number; image: EventImage;
}
export interface CheckoutSession {
  id: string; fingerprint: string; createdAt: number; expiresAt: number;
  status: 'active' | 'expired' | 'invalidated'; lines: PurchaseLine[];
}
export interface PaymentAttempt {
  id: string; sessionId: string; method: PaymentMethod; scenario: PaymentScenario;
  status: PaymentStatus; readyAt: number; attendees: string[];
}
export interface DemoOrder {
  id: string; sessionId: string; fingerprint: string; createdAt: number;
  lines: PurchaseLine[]; totalCents: number; tickets: WalletTicket[]; settled: boolean;
  settlement?: { beforeSignature:string; after:CartLine[] };
}
export interface CommerceDocument {
  version: 1; session: CheckoutSession | null; attempt: PaymentAttempt | null; orders: DemoOrder[];
}
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void; }
export interface DemoCommercePort {
  read(): CommerceDocument;
  begin(lines:CartLine[],events:AforoEvent[],now:number,restart?:boolean):CheckoutSession;
  inspect(lines:CartLine[],events:AforoEvent[],now:number):CommerceDocument;
  startPayment(lines:CartLine[],events:AforoEvent[],method:PaymentMethod,scenario:PaymentScenario,attendees:string[],now:number):PaymentAttempt;
  finishPayment(lines:CartLine[],events:AforoEvent[],now:number):DemoOrder|null;
  markSettled(id:string):void;
  prepareSettlement(id:string,lines:CartLine[]):{beforeSignature:string;after:CartLine[]};
  getOrder(id:string):DemoOrder|undefined;
}

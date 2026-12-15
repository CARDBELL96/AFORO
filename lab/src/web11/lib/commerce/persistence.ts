import type { CommerceDocument, StoragePort } from './contracts';
import { sanitizeLines } from '../cart';

export const COMMERCE_KEY = 'aforo.web11.commerce.v1';
export class MemoryStorage implements StoragePort {
  private values = new Map<string,string>();
  getItem(key:string) { return this.values.get(key) ?? null; }
  setItem(key:string,value:string) { this.values.set(key,value); }
}
export function browserStorage(): StoragePort {
  return {getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)};
}
export function latestCart() {
  try {return sanitizeLines(JSON.parse(browserStorage().getItem('aforo.web11.cart.v1')??'[]'));}
  catch {return [];}
}
export function readCommerce(storage:StoragePort): CommerceDocument {
  const empty:CommerceDocument={version:1,session:null,attempt:null,orders:[]};
  try {
    const doc=JSON.parse(storage.getItem(COMMERCE_KEY)??'null');
    if(!doc || doc.version!==1 || !Array.isArray(doc.orders)) return empty;
    if(doc.session && (typeof doc.session.id!=='string' || !Number.isFinite(doc.session.expiresAt) || !Array.isArray(doc.session.lines))) return empty;
    if(doc.attempt && (!Array.isArray(doc.attempt.attendees) || typeof doc.attempt.id!=='string')) return empty;
    if(doc.orders.some((o:Record<string,unknown>)=>!o || typeof o.id!=='string' || !Array.isArray(o.tickets) || !Array.isArray(o.lines) || !Number.isFinite(o.totalCents))) return empty;
    return doc as CommerceDocument;
  } catch { return empty; }
}
export function writeCommerce(storage:StoragePort,doc:CommerceDocument) {
  try {storage.setItem(COMMERCE_KEY,JSON.stringify(doc));}
  catch {throw new Error('No pudimos guardar la operación local. Habilita el almacenamiento y vuelve a intentarlo. No se ha realizado ningún cobro.');}
}
/** Serializa pestañas del mismo origen si el navegador lo permite; no es una garantía distribuida. */
export async function withCommerceLock<T>(action:()=>T|Promise<T>):Promise<T> {
  if(typeof navigator!=='undefined' && navigator.locks) return navigator.locks.request('aforo-demo-purchase',action);
  return action();
}

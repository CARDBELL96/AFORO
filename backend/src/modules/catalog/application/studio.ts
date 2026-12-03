import { randomUUID } from 'node:crypto';
import { BusinessError, conflict, missing, type Sql, type Transaction } from '../../../shared';

export interface StudioSector { id: string; name: string; priceCents: number; capacity: number }
export type EventLifecycleAction = 'archive' | 'restore' | 'cancel' | 'delete';
export interface StudioRecord { id: string; details: Record<string, unknown>; publishedEventId?: string; lifecycleStatus?: 'active' | 'archived' | 'cancelled' }
export interface StudioCatalogStore {
  adminEvents():Promise<{published:number;recent:{id:string;organizationId:string;title:string;published:boolean;publishedEventId?:string;lifecycleStatus?:string;sectors?:{id:string;name:string}[]}[]}>;
  eventName(organization:string,id:string):Promise<string|undefined>;
  lifecycle?(organization:string,id:string,action:EventLifecycleAction):Promise<{status:string;deleted?:boolean}>;
  saveMedia(id:string,organization:string,type:string,content:Buffer):Promise<boolean>;
  media(id:string,organization?:string):Promise<{type:string;content:Buffer}|undefined>;
  ownsMedia(organization:string,ids:string[]):Promise<boolean>;
  list(organization: string): Promise<{ venues: StudioRecord[]; events: StudioRecord[] }>;
  saveVenue(organization: string, id: string, details: Record<string, unknown>): Promise<boolean>;
  saveEvent(organization: string, id: string, venueId: string | null, details: Record<string, unknown>): Promise<boolean>;
  lockEvent(organization: string, id: string): Promise<StudioRecord | undefined>;
  publish(organization: string, id: string, publicId: string, slug: string, title: string, sectors: StudioSector[]): Promise<void>;
}
export class StudioCatalog {
  constructor(
    private readonly store: StudioCatalogStore,
    private readonly tx: Transaction,
    private readonly storeIn: (db: Sql) => StudioCatalogStore,
    private readonly initializeCapacity: (db: Sql, event: string, sectors: StudioSector[]) => Promise<void>,
    private readonly invalidate: () => Promise<void>,
  ) {}
  list(organization: string) { return this.store.list(organization); }
  adminEvents() { return this.store.adminEvents(); }
  eventName(organization:string,id:string) { return this.store.eventName(organization,id); }
  async setLifecycle(organization:string,id:string,action:EventLifecycleAction) {
    if (!this.store.lifecycle) throw new BusinessError(503,'FEATURE_UNAVAILABLE','Ciclo de vida de eventos no disponible.');
    const result = await this.tx(db => this.storeIn(db).lifecycle!(organization,id,action));
    await this.invalidate().catch(() => undefined);
    return result;
  }
  async uploadMedia(organization:string,type:unknown,encoded:unknown) {
    if (typeof encoded!=='string' || encoded.length>2796204 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
      throw new BusinessError(422,'INVALID_IMAGE','Imagen no válida.');
    const content=Buffer.from(encoded,'base64');
    const jpeg=content[0]===255 && content[1]===216 && content[2]===255;
    const png=content.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const webp=content.toString('ascii',0,4)==='RIFF' && content.toString('ascii',8,12)==='WEBP';
    if (content.length<16 || content.length>2097152 ||
        !((type==='image/jpeg' && jpeg) || (type==='image/png' && png) || (type==='image/webp' && webp)))
      throw new BusinessError(422,'INVALID_IMAGE','Usa JPG, PNG o WebP de hasta 2 MiB.');
    const id=randomUUID();
    const stored=await this.tx(db=>this.storeIn(db).saveMedia(id,organization,type,content));
    if(!stored)throw new BusinessError(429,'MEDIA_QUOTA','La organización alcanzó el límite de imágenes.');
    return {id};
  }
  async media(id:string,organization?:string) {
    const media=await this.store.media(id,organization);
    if (!media) throw missing();
    return media;
  }
  private async requireImages(organization:string,values:unknown[]) {
    const ids=[...new Set(values)];
    if (ids.length>24 || ids.some(id=>typeof id!=='string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) ||
        !await this.store.ownsMedia(organization,ids as string[]))
      throw new BusinessError(422,'INVALID_MEDIA','Elige imágenes cargadas en esta organización.');
  }
  async saveVenue(organization: string, id: string | undefined, details: Record<string, unknown>) {
    if (Array.isArray(details.photos)) await this.requireImages(organization,details.photos);
    const key = id ?? randomUUID();
    if (!await this.store.saveVenue(organization,key,details)) throw missing();
    return { id: key, details };
  }
  async saveEvent(organization: string, id: string | undefined, venueId: string | null, details: Record<string, unknown>) {
    if (details.images && typeof details.images==='object') await this.requireImages(organization,Object.values(details.images));
    const key = id ?? randomUUID();
    if (!await this.store.saveEvent(organization,key,venueId,details))
      throw conflict('DRAFT_UNAVAILABLE','No se puede guardar este borrador.');
    return { id: key, details };
  }
  async publish(organization: string, id: string) {
    const eventId = await this.tx(async db => {
      const store = this.storeIn(db);
      const event = await store.lockEvent(organization,id);
      if (!event) throw missing();
      if (event.publishedEventId) return event.publishedEventId;
      const details = event.details;
      const sectors = details.sectors;
      if (typeof details.name !== 'string' || !details.name.trim() || typeof details.date !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(details.date) || !Number.isFinite(Date.parse(details.date)) ||
          typeof details.venueId !== 'string' || !Array.isArray(sectors) || !sectors.length || sectors.length > 32)
        throw new BusinessError(422,'DRAFT_INCOMPLETE','Confirma fecha, recinto y sectores antes de publicar.');
      const offer = sectors.map((value: unknown): StudioSector => {
        if (!value || typeof value !== 'object') throw new BusinessError(422,'INVALID_SECTOR','Revisa los sectores.');
        const { id, name, price, capacity } = value as Record<string, unknown>;
        const cents = typeof price === 'number' ? Math.round(price * 100) : NaN;
        if (typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id) || typeof name !== 'string' || !name.trim() ||
            typeof price !== 'number' || !Number.isInteger(cents) || Math.abs(price * 100 - cents) > 1e-6 ||
            cents < 1 || cents > 10000000 || typeof capacity !== 'number' ||
            !Number.isInteger(capacity) || capacity < 1 || capacity > 100000)
          throw new BusinessError(422,'INVALID_SECTOR','Confirma el precio y aforo de cada sector.');
        return { id,name,priceCents:cents,capacity };
      });
      if (new Set(offer.map(s => s.id)).size !== offer.length)
        throw new BusinessError(422,'DUPLICATE_SECTOR','Los sectores deben tener identificadores distintos.');
      const publicId = 'studio-' + id;
      await store.publish(organization,id,publicId,publicId,details.name.trim(),offer);
      await this.initializeCapacity(db,publicId,offer);
      return publicId;
    });
    await this.invalidate().catch(() => undefined);
    return { eventId };
  }
}

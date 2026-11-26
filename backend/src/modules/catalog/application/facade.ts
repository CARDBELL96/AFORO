export interface Sector { eventId: string; id: string; name: string; priceCents: number; }
export interface PublicEvent {
  id: string; slug: string; title: string;
  sectors: Pick<Sector, 'id' | 'name' | 'priceCents'>[];
}
export interface CatalogReader { events(): Promise<PublicEvent[]>; }
export interface SectorLookup { sector(eventId: string, sectorId: string): Promise<Sector>; }
export interface ICatalogModuleFacade extends CatalogReader, SectorLookup {}

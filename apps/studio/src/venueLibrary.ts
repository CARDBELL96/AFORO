import { inventoryFor } from "./ledger";
import type { EventData } from "./models";
import { overlaps, validateVenue, type Plan, type Venue } from "./venue";

export type Location = {
  name: string; address: string; city: string; country: string;
  latitude?: number; longitude?: number; placeId?: string;
  source: "manual" | "google";
};
export const venueTypes = ["Arena", "Auditorio", "Festival", "Club", "Otro"] as const;
export type VenueRecord = {
  id: string; location: Location; type: typeof venueTypes[number];
  reference: string; capacity?: number; accesses: string; services: string; notes: string;
  photos?: string[]; plan?: Plan;
};
export const venueStorage = "aforo-venues-v1";

export function coordinates(lat: string, lng: string) {
  if (!lat.trim() && !lng.trim()) return {};
  const latitude = Number(lat), longitude = Number(lng);
  if (!lat.trim() || !lng.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

export function directions(location: Location) {
  const destination = location.latitude !== undefined && location.longitude !== undefined
    ? location.latitude + "," + location.longitude
    : [location.name, location.address, location.city, location.country].filter(Boolean).join(", ");
  const query = new URLSearchParams({ api: "1", destination });
  if (location.placeId) query.set("destination_place_id", location.placeId);
  return "https://www.google.com/maps/dir/?" + query;
}

export function reusablePlan(event: EventData): Plan | undefined {
  if (!event.venuePlan) return;
  const copy = structuredClone(event.venuePlan);
  for (const element of copy.elements) {
    if (element.kind === "sector") {
      delete element.color;
      delete element.name;
    }
  }
  return copy;
}

export function applyVenuePlan(event: EventData, plan: Plan): Venue | undefined {
  if (event.sold || Object.values(event.sectorCommitments ?? {}).some((entry) => entry.issued || entry.held) ||
      inventoryFor(event).some((entry) => entry.issued || entry.held)) return;
  const copy = structuredClone(plan);
  const sectors = copy.elements.filter((element) => element.kind === "sector").map((element, index) => {
    element.id = "sector-" + crypto.randomUUID();
    return { id: element.id, name: element.name || "Sector " + (index + 1), color: "#ff795f", capacity: 1, price: 0 };
  });
  const result = { plan: copy, sectors };
  if (!validateVenue(result, {}) && !overlaps(copy).some((clash) => !clash.intentional)) return result;
}

export function confirmedVenueContext(event: EventData, venue?: VenueRecord) {
  const location = event.location;
  if (!location) return "";
  const lines = [
    "Datos aportados y confirmados por la organización: " + location.name + ", " + location.city + ", " + location.country,
    venue?.capacity ? "Capacidad referencial registrada (no autorizada): " + venue.capacity : "",
    venue?.accesses ? "Accesos y salidas registrados sin certificación: " + venue.accesses : "",
    venue?.services ? "Servicios anotados: " + venue.services : "",
    venue?.notes ? "Anotaciones logísticas: " + venue.notes : "",
    "No inventes establecimientos reales, coordenadas, dimensiones, aforos autorizados ni hechos de seguridad. Propón solo estimaciones y recomendaciones sujetas a revisión.",
  ];
  const rule = lines.pop()!;
  return lines.filter(Boolean).join(". ").replace(/[<>\u0000]/g, " ").slice(0, 649 - rule.length) + "\n" + rule;
}

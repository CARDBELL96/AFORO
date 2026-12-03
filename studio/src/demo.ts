import type { EventData } from "./models";
export const modules = [
  "Ventas",
  "Entradas",
  "Audiencia",
  "Accesos",
  "Equipo",
  "Configuración",
] as const;
export const slug = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export const statuses = [
  "En venta",
  "Borrador",
  "Agotado",
  "Finalizado",
  "Cancelado",
] as const;
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function writeLocal(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}
export function sectorsFor(event: EventData) {
  if (event.sectors?.length) return event.sectors;
  if (event.capacity === 1) return [{ name: "General", capacity: 1, color: "#D8F36A", price: event.sold ? event.revenue / event.sold : 60 }];
  const first = Math.floor(event.capacity * 0.4);
  return [
    {
      name: "Preferente",
      capacity: first,
      color: "#FF5538",
      price: event.sold ? event.revenue / event.sold : 100,
    },
    {
      name: "General",
      capacity: event.capacity - first,
      color: "#D8F36A",
      price: event.sold ? event.revenue / event.sold : 60,
    },
  ];
}

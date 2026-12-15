import type { EventData } from "./models";
export const organizer = {
  name: "Organizador AFORO",
  firstName: "organizador",
  initials: "AF",
};

export const initialEvents: EventData[] = [
  {
    id: "vertice",
    name: "Vértice Festival 2026",
    date: "2026-12-12",
    place: "Estadio Ciudad de Ayacucho",
    status: "En venta",
    capacity: 4500,
    sold: 3420,
    revenue: 342000,
    theme: "vertice",
    day: "12",
    month: "DIC",
  },
  {
    id: "ritmo",
    name: "Ritmo Andino",
    date: "2026-12-19",
    place: "Huamanga",
    status: "En venta",
    capacity: 2000,
    sold: 860,
    revenue: 51600,
    theme: "ritmo",
    day: "19",
    month: "DIC",
  },
  {
    id: "indie",
    name: "Indie Nights",
    date: "2027-01-16",
    place: "Lima",
    status: "Borrador",
    capacity: 800,
    sold: 0,
    revenue: 0,
    theme: "indie",
    day: "16",
    month: "ENE",
  },
  {
    id: "electro",
    name: "Electro Sur",
    date: "2027-02-06",
    place: "Arequipa",
    status: "En venta",
    capacity: 3000,
    sold: 1260,
    revenue: 113400,
    theme: "electro",
    day: "06",
    month: "FEB",
  },
];
export const number = (n: number) => new Intl.NumberFormat("es-PE").format(n);
export const money = (n: number) => `S/ ${number(n)}`;
export const dateLabel = (d: string) =>
  !d ? "Fecha por definir" : new Date(d + "T12:00:00").toLocaleDateString("es-PE", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

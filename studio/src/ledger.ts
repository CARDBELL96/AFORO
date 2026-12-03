import { sectorsFor } from "./demo";
import { withIds } from "./venue";
import type { EventData } from "./models";

export const methods = [
  "Tarjeta",
  "Billetera digital",
  "Transferencia",
] as const;
export const purchaseLimit = 4;

export function inventoryFor(event: EventData) {
  const sectors = withIds(sectorsFor(event));
  if (event.sectorCommitments)
    return sectors.map((sector) => {
      const lock = event.sectorCommitments?.[sector.id!];
      const issued = lock?.issued ?? 0,
        held = lock?.held ?? 0;
      return {
        ...sector,
        issued,
        held,
        available: sector.capacity - issued - held,
      };
    });
  let capacity = 0;
  let sold = 0;
  let reserved = 0;
  let free = 0;
  const reservations =
    event.status === "En venta"
      ? Math.min(12, Math.max(0, event.capacity - event.sold))
      : 0;
  return sectors.map((sector) => {
    capacity += sector.capacity;
    const nextSold = event.capacity > 0 ? Math.floor((event.sold * capacity) / event.capacity) : 0;
    const issued = nextSold - sold;
    free += sector.capacity - issued;
    const nextReserved = reservations
      ? Math.floor((reservations * free) / (event.capacity - event.sold))
      : 0;
    const held = nextReserved - reserved;
    sold = nextSold;
    reserved = nextReserved;
    return {
      ...sector,
      issued,
      held,
      available: sector.capacity - issued - held,
    };
  });
}
export const reservedFor = (event: EventData) =>
  inventoryFor(event).reduce((sum, row) => sum + row.held, 0);

export interface Order {
  id:string;
  buyer:string;
  event:string;
  eventId:string;
  sector:string;
  sectorIndex:number;
  sectorId:string;
  qty:number;
  amount:number;
  date:string;
  method:typeof methods[number] | "Sin confirmar";
  state:"Pagado" | "Reservado" | "Anulado";
}
export function ledgerFor(events: EventData[]):Order[] {
  return events.flatMap<Order>((event) => {
    if (event.connectedOrders) return event.connectedOrders.map(order=>{
      const sectors=sectorsFor(event);
      const sectorIndex=sectors.findIndex(sector=>sector.id===order.sectorId);
      const method=order.method==='card' ? methods[0] : order.method ? methods[1] : 'Sin confirmar' as const;
      return {id:order.id,buyer:'',event:event.name,eventId:event.id,sector:sectors[sectorIndex]?.name??order.sectorId,
        sectorIndex,sectorId:order.sectorId,qty:order.quantity,amount:order.cents/100,date:order.at.slice(0,10),method,state:order.state};
    });
    let index = 0;
    let issued = 0;
    const totalCents = Math.round(event.revenue * 100);
    return inventoryFor(event).flatMap((sector, sectorIndex) => {
      const groups = (
        quantity: number,
        state: "Pagado" | "Reservado" | "Anulado",
      ) => {
        const orders = [];
        for (let left = quantity; left > 0;) {
          const qty = Math.min(
            left,
            purchaseLimit,
            (index % purchaseLimit) + 1,
          );
          const date = new Date(event.date + "T12:00:00Z");
          date.setUTCDate(date.getUTCDate() - 2 - (index % 92));
          const amount =
            state === "Pagado" && event.sold
              ? (Math.round(((issued + qty) * totalCents) / event.sold) -
                  Math.round((issued * totalCents) / event.sold)) /
                100
              : 0;
          if (state === "Pagado") issued += qty;
          index++;
          left -= qty;
          orders.push({
            id: event.id + "-" + String(index).padStart(4, "0"),
            buyer:
              "Comprador DEMO " +
              event.id.toUpperCase() +
              "-" +
              Math.ceil(index / 2),
            event: event.name,
            eventId: event.id,
            sector: sector.name,
            sectorIndex,
            sectorId: sector.id!,
            qty,
            amount,
            date: date.toISOString().slice(0, 10),
            method: methods[(index - 1) % methods.length],
            state,
          });
        }
        return orders;
      };
      return [
        ...groups(sector.issued, "Pagado"),
        ...groups(sector.held, "Reservado"),
        ...groups(sectorIndex === 0 && event.sold ? 2 : 0, "Anulado"),
      ];
    });
  });
}

export function accessFor(event: EventData, phase: string) {
  if(event.connectedAttendance) return event.connectedAttendance;
  const accepted =
    phase === "Durante"
      ? Math.floor(event.sold * 0.46)
      : phase === "Después"
        ? Math.floor(event.sold * 0.91)
        : 0;
  const rejected = accepted ? Math.max(1, Math.floor(accepted * 0.018)) : 0;
  return { accepted, rejected };
}

export function csvDownload(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value);
          const safe =
            typeof value === "string" && /^[=+@\-\t\r]/.test(text)
              ? "'" + text
              : text;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

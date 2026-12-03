import { methods } from "./ledger";
import type { Order } from "./ledger";
export type SalesFilters = {
  event: string;
  month: string;
  sector: string;
  state: string;
  method: string;
  query: string;
};
export const emptySales: SalesFilters = {
  event: "",
  month: "",
  sector: "",
  state: "",
  method: "",
  query: "",
};
const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export const sectorKey = (eventId: string, sectorId: string) =>
  eventId + "/" + sectorId;
export function selectOrders(orders: Order[], filter: SalesFilters) {
  const query = normalize(filter.query.trim());
  return orders
    .filter(
      (order) =>
        (!filter.event || order.eventId === filter.event) &&
        (!filter.month || order.date.startsWith(filter.month)) &&
        (!filter.sector ||
          sectorKey(order.eventId, order.sectorId) === filter.sector) &&
        (!filter.state || order.state === filter.state) &&
        (!filter.method || order.method === filter.method) &&
        (!query ||
          normalize(
            [order.id, order.buyer, order.event, order.sector].join(" "),
          ).includes(query)),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
export function totals(orders: Order[]) {
  return orders.reduce(
    (out, order) => {
      if (order.state === "Pagado") {
        out.cents += Math.round(order.amount * 100);
        out.paid += order.qty;
      }
      if (order.state === "Reservado") out.reserved += order.qty;
      return out;
    },
    { cents: 0, paid: 0, reserved: 0 },
  );
}
export function groupRevenue(orders: Order[], key: (order: Order) => string) {
  const result = new Map<string, number>();
  orders
    .filter((row) => row.state === "Pagado")
    .forEach((row) => {
      const id = key(row);
      result.set(id, (result.get(id) ?? 0) + Math.round(row.amount * 100));
    });
  return result;
}
export function previousMonth(value: string) {
  const date = new Date(value + "-01T12:00:00Z");
  date.setUTCMonth(date.getUTCMonth() - 1);
  return date.toISOString().slice(0, 7);
}
export function daysInMonth(month: string) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
}
export function timeline(orders: Order[], month: string, comparison: Order[]) {
  const bins: Map<string, number> = groupRevenue(orders, (order) =>
    month ? order.date.slice(8) : order.date.slice(0, 7),
  );
  if (month) {
    const previous = groupRevenue(comparison, (order) => order.date.slice(8));
    const count = Math.max(
      ...[month, comparison[0]?.date.slice(0, 7)]
        .filter(Boolean)
        .map((item) => daysInMonth(item!)),
    );
    let value = 0,
      compare = 0;
    return Array.from({ length: count }, (_, i) => {
      const label = String(i + 1).padStart(2, "0");
      value += bins.get(label) ?? 0;
      compare += previous.get(label) ?? 0;
      return { label, value, compare };
    });
  }
  const periods = [...bins.keys()].sort();
  if (!periods.length) return [];
  const result: { label: string; value: number; compare: number }[] = [];
  for (
    let label = periods.at(-1)!;
    label >= periods[0];
    label = previousMonth(label)
  )
    result.unshift({ label, value: bins.get(label) ?? 0, compare: 0 });
  return result;
}
export function payments(rows: Order[]) {
  const groups = groupRevenue(rows, (order) => order.method);
  return methods.map((method) => ({ method, cents: groups.get(method) ?? 0 }));
}
export function paymentPercentages(cents: number[]) {
  const total = cents.reduce((sum, value) => sum + value, 0);
  if (!total) return cents.map(() => 0);
  const units = cents.map((value) => (1000 * value) / total);
  const rounded = units.map(Math.floor);
  const remainder = 1000 - rounded.reduce((sum, value) => sum + value, 0);
  units
    .map((value, i) => ({ i, fraction: value - rounded[i] }))
    .sort((a, b) => b.fraction - a.fraction)
    .slice(0, remainder)
    .forEach(({ i }) => rounded[i]++);
  return rounded.map((value) => value / 10);
}
export function salesCsv(rows: Order[]): (string | number)[][] {
  return [
    [
      "Orden",
      "Fecha",
      "Evento",
      "Sector",
      "Entradas",
      "Importe PEN",
      "Método DEMO",
      "Estado",
    ],
    ...rows.map((row) => [
      row.id,
      row.date,
      row.event,
      row.sector,
      row.qty,
      row.amount.toFixed(2),
      row.method,
      row.state,
    ]),
  ];
}

export function salesAIContext(
  rows: Order[],
  scope: { key: string; capacity: number; issued: number }[],
  month: string,
) {
  const groups = new Map<string, Order[]>();
  for (const row of rows) {
    const key = sectorKey(row.eventId, row.sectorId);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  const capacity = scope.reduce((sum, sector) => sum + sector.capacity, 0);
  const issued = scope.reduce((sum, sector) => sum + sector.issued, 0);
  const metrics = totals(rows);
  return {
    demo: "DEMO",
    revenueCents: metrics.cents, paid: metrics.paid, reserved: metrics.reserved,
    issued, capacity, occupancy: capacity ? (issued / capacity) * 100 : 0,
    sectors: scope.slice(0, 24).map((sector, index) => ({
      label: "Sector " + (index + 1), capacity: sector.capacity, ...totals(groups.get(sector.key) ?? []),
    })),
    timeline: timeline(rows, month, []).slice(-36).map((point) => ({ label: point.label, cents: point.value })),
    methods: payments(rows),
  };
}

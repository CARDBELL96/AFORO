import type { EventData, Sector } from "./models";
export const templates = ["Arena", "Auditorio", "Festival", "Club"] as const;
export type Template = (typeof templates)[number];
export type Shape = "rect" | "polygon" | "curve";
export type Kind = "sector" | "stage" | "aisle" | "bar" | "zone";
export type Element = {
  id: string;
  kind: Kind;
  shape: Shape;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  name?: string;
  color?: string;
  overlay?: boolean;
  points?: Point[];
};
export type Point = [number, number];
export type Plan = { template: Template; elements: Element[] };
export type Venue = { plan: Plan; sectors: Sector[] };
export type Commitment = Record<string, { issued: number; held: number }>;
export type History<T> = { past: T[]; present: T; future: T[] };
export const snapshot = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
});
export function remember<T>(history: History<T>, next: T): History<T> {
  return {
    past: [...history.past.slice(-69), history.present],
    present: next,
    future: [],
  };
}
export function undo<T>(history: History<T>): History<T> {
  return history.past.length
    ? {
        past: history.past.slice(0, -1),
        present: history.past.at(-1)!,
        future: [history.present, ...history.future],
      }
    : history;
}
export function redo<T>(history: History<T>): History<T> {
  return history.future.length
    ? {
        past: [...history.past, history.present],
        present: history.future[0],
        future: history.future.slice(1),
      }
    : history;
}
export const width = 840,
  height = 560;
export const kinds: Record<Kind, string> = {
  sector: "Sector vendible",
  stage: "Escenario",
  aisle: "Pasillo",
  bar: "Barra / servicio",
  zone: "Zona informativa",
};
const palette = [
  "#D8F36A",
  "#B0A7FF",
  "#70CEE2",
  "#FF987D",
  "#E8BE72",
  "#F596C5",
];
const element = (
  id: string,
  shape: Shape,
  x: number,
  y: number,
  w: number,
  h: number,
  rotation = 0,
): Element => ({
  id,
  kind: "sector",
  shape,
  x,
  y,
  width: w,
  height: h,
  rotation,
});
const fixtures: Record<Template, Element[]> = {
  Arena: [
    element("", "curve", 420, 143, 554, 132),
    element("", "polygon", 420, 338, 385, 170),
    element("", "curve", 420, 475, 580, 100, 180),
    element("", "curve", 109, 304, 248, 90, -90),
    element("", "curve", 731, 304, 248, 90, 90),
  ],
  Auditorio: [
    element("", "polygon", 420, 235, 290, 116),
    element("", "curve", 420, 371, 480, 105, 180),
    element("", "polygon", 420, 474, 563, 68),
    element("", "polygon", 156, 260, 112, 143, -14),
    element("", "polygon", 684, 260, 112, 143, 14),
  ],
  Festival: [
    element("", "polygon", 333, 220, 338, 150, -7),
    element("", "polygon", 449, 402, 522, 173, 7),
    element("", "polygon", 654, 246, 210, 147, 18),
    element("", "curve", 145, 402, 168, 119, -28),
    element("", "polygon", 686, 422, 155, 111, -12),
  ],
  Club: [
    element("", "polygon", 421, 302, 276, 230),
    element("", "curve", 170, 275, 259, 119, -90),
    element("", "curve", 669, 275, 259, 119, 90),
    element("", "rect", 421, 474, 243, 58),
    element("", "rect", 668, 450, 115, 77),
  ],
};
const stagePositions: Record<Template, Point> = {
  Arena: [420, 222],
  Auditorio: [420, 92],
  Festival: [331, 87],
  Club: [420, 134],
};
const areaNames: Record<Template, string[]> = {
  Arena: [
    "Tribuna norte",
    "Campo central",
    "Tribuna sur",
    "Perímetro oeste",
    "Perímetro este",
  ],
  Auditorio: [
    "Platea",
    "Primer nivel",
    "Segundo nivel",
    "Palco oeste",
    "Palco este",
  ],
  Festival: [
    "Explanada A",
    "Explanada B",
    "Explanada C",
    "Descanso",
    "Zona de servicios",
  ],
  Club: ["Pista", "VIP oeste", "VIP este", "Sala auxiliar", "Lounge"],
};
export const templateFor = (value?: string): Template =>
  value === "Espacio abierto"
    ? "Festival"
    : (templates.find((name) => name === value) ?? "Arena");
export const withIds = (sectors: Sector[]): Sector[] =>
  sectors.map((sector, index) => ({
    ...sector,
    id: sector.id ?? "sector-" + (index + 1),
  }));
export function design(template: Template, sectors: Sector[]): Plan {
  const [x, y] = stagePositions[template];
  const fixed: Element[] = [
    {
      ...element("stage", "rect", x, y, template === "Club" ? 160 : 215, 44),
      kind: "stage",
      name: template === "Club" ? "Cabina DJ" : "Escenario",
    },
    {
      ...element(
        "aisle",
        "rect",
        template === "Festival" ? 572 : 420,
        template === "Arena"
          ? 493
          : template === "Auditorio"
            ? 302
            : template === "Club"
              ? 438
              : 314,
        template === "Auditorio" ? 555 : 180,
        20,
      ),
      kind: "aisle",
      name: "Pasillo",
      rotation: template === "Festival" ? -14 : 0,
      overlay: true,
    },
    {
      ...element(
        "bar",
        "rect",
        template === "Festival" ? 678 : 126,
        template === "Arena"
          ? 81
          : template === "Auditorio"
            ? 77
            : template === "Club"
              ? 448
              : 90,
        105,
        36,
      ),
      kind: "bar",
      name: "Servicios",
    },
  ];
  return {
    template,
    elements: [
      ...fixed,
      ...fixtures[template]
        .slice(sectors.length)
        .map((area, index): Element => ({
          ...area,
          id: "zone-" + (sectors.length + index),
          kind: "zone",
          name: areaNames[template][sectors.length + index],
          color: "#777F98",
          overlay: true,
        })),
      ...withIds(sectors).map((sector, index) => {
        const preset = fixtures[template][index];
        return preset
          ? { ...preset, id: sector.id! }
          : element(
              sector.id!,
              "rect",
              100 + (index % 6) * 125,
              485 - Math.floor((index - 5) / 6) * 38,
              112,
              32,
            );
      }),
    ],
  };
}
export function createElement(
  id: string,
  kind: Kind,
  shape: Shape,
  x: number,
  y: number,
  pointList?: Point[],
): Element {
  const next = element(
    id,
    shape,
    x,
    y,
    kind === "aisle" ? 130 : 106,
    kind === "aisle" ? 21 : 72,
  );
  return {
    ...next,
    kind,
    ...(kind !== "sector"
      ? { name: kinds[kind], color: "#8D90A5", overlay: kind === "aisle" }
      : {}),
    points: pointList,
  };
}
export function addElement(venue: Venue, item: Element): Venue {
  return {
    plan: { ...venue.plan, elements: [...venue.plan.elements, item] },
    sectors:
      item.kind !== "sector"
        ? venue.sectors
        : [
            ...venue.sectors,
            {
              id: item.id,
              name: "Sector " + (venue.sectors.length + 1),
              color: palette[venue.sectors.length % palette.length],
              capacity: 100,
              price: 50,
            },
          ],
  };
}
export function removeElement(
  venue: Venue,
  id: string,
  locked: Commitment,
): Venue {
  const usage = locked[id];
  if (usage && usage.issued + usage.held > 0) return venue;
  if (venue.sectors.length === 1 && venue.sectors[0].id === id) return venue;
  return {
    plan: {
      ...venue.plan,
      elements: venue.plan.elements.filter((item) => item.id !== id),
    },
    sectors: venue.sectors.filter((item) => item.id !== id),
  };
}
export function changeElement(
  venue: Venue,
  id: string,
  patch: Partial<Element>,
): Venue {
  return {
    ...venue,
    plan: {
      ...venue.plan,
      elements: venue.plan.elements.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    },
  };
}
export function resizeElement(item: Element, dx: number, dy: number) {
  const angle = (-item.rotation * Math.PI) / 180;
  const localX = dx * Math.cos(angle) - dy * Math.sin(angle);
  const localY = dx * Math.sin(angle) + dy * Math.cos(angle);
  return {
    width: Math.max(14, Math.round(item.width + localX * 2)),
    height: Math.max(14, Math.round(item.height + localY * 2)),
  };
}
export function rotateElement(item: Element, x: number, y: number) {
  return Math.round((Math.atan2(y - item.y, x - item.x) * 180) / Math.PI + 90);
}
const trapezoid: Point[] = [
  [-0.45, -0.5],
  [0.45, -0.5],
  [0.5, 0.28],
  [0.35, 0.5],
  [-0.35, 0.5],
  [-0.5, 0.28],
];
const rectangle: Point[] = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
];
const curve: Point[] = [
  ...Array.from({ length: 17 }, (_, i): Point => {
    const x = i / 16 - 0.5;
    return [x, 1.46 * x * x - 0.5];
  }),
  ...Array.from({ length: 17 }, (_, i): Point => {
    const x = 0.5 - i / 16;
    return [x, 1.46 * x * x + 0.135];
  }),
];
export function outline(item: Element): Point[] {
  return item.shape === "curve"
    ? curve
    : item.shape === "polygon"
      ? (item.points ?? trapezoid)
      : rectangle;
}
export function pathFor(item: Element) {
  if (item.shape === "curve") {
    const w = item.width,
      h = item.height;
    return `M ${-w / 2} ${-0.135 * h} Q 0 ${-0.865 * h} ${w / 2} ${-0.135 * h} L ${w / 2} ${h / 2} Q 0 ${-0.23 * h} ${-w / 2} ${h / 2} Z`;
  }
  return (
    outline(item)
      .map(
        ([x, y], i) =>
          (i ? "L" : "M") + ` ${x * item.width} ${y * item.height}`,
      )
      .join(" ") + " Z"
  );
}
function polygon(item: Element) {
  const angle = (item.rotation * Math.PI) / 180;
  return outline(item).map(([x, y]): Point => [
    item.x +
      x * item.width * Math.cos(angle) -
      y * item.height * Math.sin(angle),
    item.y +
      x * item.width * Math.sin(angle) +
      y * item.height * Math.cos(angle),
  ]);
}
const cross = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function intersects(a: Point, b: Point, c: Point, d: Point) {
  return (
    cross(a, b, c) * cross(a, b, d) < -1e-6 &&
    cross(c, d, a) * cross(c, d, b) < -1e-6
  );
}
function contains(points: Point[], [x, y]: Point) {
  let inside = false;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside;
  });
  return inside;
}
export function overlaps(plan: Plan) {
  const shapes = plan.elements.map((item) => ({ item, points: polygon(item) }));
  return shapes.flatMap(({ item: a, points: p }, i) =>
    shapes.slice(i + 1).flatMap(({ item: b, points: q }) => {
      if (a.kind !== "sector" && b.kind !== "sector") return [];
      const crossing = p.some((point, index) =>
        q.some((other, j) =>
          intersects(
            point,
            p[(index + 1) % p.length],
            other,
            q[(j + 1) % q.length],
          ),
        ),
      );
      const interior = (poly: Point[]) =>
        poly.map(([x, y], i): Point => [
          (x + poly[(i + 1) % poly.length][0]) / 2,
          (y + poly[(i + 1) % poly.length][1]) / 2,
        ]);
      const collision =
        crossing ||
        p.some((point) => contains(q, point)) ||
        q.some((point) => contains(p, point)) ||
        interior(p).some((point) => contains(q, point)) ||
        interior(q).some((point) => contains(p, point));
      return collision
        ? [{ a: a.id, b: b.id, intentional: !!(a.overlay || b.overlay) }]
        : [];
    }),
  );
}
export function geometryIssue(item: Element) {
  if (
    ![item.x, item.y, item.width, item.height, item.rotation].every(
      Number.isFinite,
    ) ||
    item.width < 14 ||
    item.height < 14 ||
    item.width > width ||
    item.height > height
  )
    return "Revisa las dimensiones y la rotación del plano.";
  if (item.shape === "polygon" && item.points) {
    const points = item.points;
    const area =
      Math.abs(
        points.reduce((sum, [x, y], i) => {
          const [a, b] = points[(i + 1) % points.length];
          return sum + x * b - y * a;
        }, 0),
      ) / 2;
    if (
      points.length < 3 ||
      area < 0.005 ||
      points.some(
        ([x, y]) =>
          !Number.isFinite(x) ||
          !Number.isFinite(y) ||
          Math.abs(x) > 0.51 ||
          Math.abs(y) > 0.51,
      )
    )
      return "El polígono necesita al menos tres vértices válidos.";
    if (
      points.some((point, i) =>
        points.some(
          (other, j) =>
            i + 1 < j &&
            !(i === 0 && j === points.length - 1) &&
            intersects(
              point,
              points[(i + 1) % points.length],
              other,
              points[(j + 1) % points.length],
            ),
        ),
      )
    )
      return "El polígono no puede cruzar sus propios lados.";
  }
  if (polygon(item).some(([x, y]) => x < 0 || y < 0 || x > width || y > height))
    return "Hay elementos fuera del plano. Ajusta su posición o tamaño.";
  return "";
}
export function validateVenue(venue: Venue, locks: Commitment) {
  const { plan, sectors } = venue;
  if (!sectors.length) return "Crea al menos un sector vendible.";
  const ids = new Set(plan.elements.map((item) => item.id));
  if (
    ids.size !== plan.elements.length ||
    new Set(sectors.map((sector) => sector.id)).size !== sectors.length ||
    sectors.length !==
      plan.elements.filter((item) => item.kind === "sector").length ||
    sectors.some(
      (sector) =>
        !plan.elements.some(
          (item) => item.kind === "sector" && item.id === sector.id,
        ),
    )
  )
    return "Revisa la correspondencia entre geometría y sectores.";
  for (const [id, lock] of Object.entries(locks)) {
    if (
      lock.issued + lock.held >
      (sectors.find((sector) => sector.id === id)?.capacity ?? 0)
    )
      return "Un sector con ventas o reservas debe conservar suficiente capacidad.";
  }
  if (
    sectors.some(
      (sector) =>
        !sector.name.trim() ||
        !Number.isInteger(sector.capacity) ||
        sector.capacity < 1 ||
        sector.capacity > 100000 ||
        !Number.isFinite(sector.price) ||
        sector.price < 0 ||
        sector.price > 1000000,
    )
  )
    return "Cada sector requiere nombre, aforo entero entre 1 y 100.000 y precio válido.";
  return plan.elements.map(geometryIssue).find(Boolean) ?? "";
}
export function loadVenue(event: EventData, sectors: Sector[]): Venue {
  const normalized = withIds(sectors);
  return {
    plan: event.venuePlan ?? design(templateFor(event.venue), normalized),
    sectors: normalized,
  };
}

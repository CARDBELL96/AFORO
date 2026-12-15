import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
const requireVite = createRequire(import.meta.resolve("vite"));
const { build } = requireVite("esbuild");
const buildResult = await build({
  stdin: {
    contents: `
export * from './src/venue';
export * from './src/eventProposal';
export * from './src/sales';
export * from './src/ledger';
export { initialEvents } from './src/data';
export { sectorsFor } from './src/demo';
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
});
const api = await import(
  "data:text/javascript;base64," +
    Buffer.from(buildResult.outputFiles[0].text).toString("base64")
);
test("los porcentajes mostrados del anillo suman 100,0 %", () => {
  assert.deepEqual(api.paymentPercentages([1, 1, 1]), [33.4, 33.3, 33.3]);
  assert.deepEqual(api.paymentPercentages([0, 0, 0]), [0, 0, 0]);
});
const {
  initialEvents,
  sectorsFor,
  design,
  templates,
  withIds,
  validateVenue,
  overlaps,
  addElement,
  removeElement,
  changeElement,
  resizeElement,
  rotateElement,
  createElement,
  snapshot,
  remember,
  undo,
  redo,
  loadVenue,
  inventoryFor,
  ledgerFor,
  accessFor,
  selectOrders,
  emptySales,
  totals,
  payments,
  previousMonth,
  timeline,
  salesCsv,
  sectorKey,
} = api;
const sectors = withIds(sectorsFor(initialEvents[0]));
const initial = { plan: design("Arena", sectors), sectors };
for (const template of templates)
  test(template + " conserva IDs y geometría válida", () => {
    const sample = withIds(
      Array.from({ length: 5 }, (_, index) => ({
        name: "Sector " + index,
        color: "#D8F36A",
        capacity: 100,
        price: 10,
      })),
    );
    const plan = design(template, sample);
    assert.equal(new Set(plan.elements.map((e) => e.id)).size, 8);
    assert.equal(validateVenue({ plan, sectors: sample }, {}), "");
    assert.ok(plan.elements.some((e) => e.kind === "stage"));
    assert.ok(plan.elements.some((e) => e.kind === "aisle"));
  });
test("las plantillas usan geometrías distintas", () =>
  assert.equal(
    new Set(
      templates.map((template) =>
        JSON.stringify(
          design(template, sectors).elements.filter((e) => e.kind === "sector"),
        ),
      ),
    ).size,
    4,
  ));
test("alta, movimiento, redimensión, rotación, undo/redo y eliminación", () => {
  const item = createElement("nuevo", "sector", "curve", 600, 390);
  const added = addElement(initial, item);
  assert.equal(added.sectors.at(-1).id, "nuevo");
  const resized = resizeElement(item, 15, 10);
  assert.deepEqual(resized, { width: 136, height: 92 });
  const changed = changeElement(added, item.id, {
    x: 645,
    y: 390,
    ...resized,
    rotation: rotateElement(item, 640, 390),
  });
  const history = remember(remember(snapshot(initial), added), changed);
  assert.equal(
    changed.plan.elements.find((e) => e.id === item.id).rotation,
    90,
  );
  assert.deepEqual(undo(history).present, added);
  assert.deepEqual(redo(undo(history)).present, changed);
  assert.deepEqual(removeElement(changed, item.id, {}), initial);
});
test("la superposición intencional se distingue de un choque", () => {
  const a = createElement("a", "sector", "rect", 100, 100);
  const b = createElement("b", "bar", "rect", 100, 100);
  assert.deepEqual(overlaps({ template: "Club", elements: [a, b] }), [
    { a: "a", b: "b", intentional: false },
  ]);
  assert.equal(
    overlaps({ template: "Club", elements: [a, { ...b, overlay: true }] })[0]
      .intentional,
    true,
  );
});
test("rechaza precio negativo, aforo comprometido y geometría fuera del plano", () => {
  const id = sectors[0].id;
  const locks = { [id]: { issued: 1300, held: 10 } };
  assert.equal(removeElement(initial, id, locks), initial);
  assert.match(
    validateVenue(
      { ...initial, sectors: [{ ...sectors[0], capacity: 1300 }, sectors[1]] },
      locks,
    ),
    /ventas o reservas/,
  );
  assert.match(
    validateVenue(
      { ...initial, sectors: [{ ...sectors[0], price: -1 }, sectors[1]] },
      locks,
    ),
    /precio/,
  );
  assert.match(
    validateVenue(changeElement(initial, id, { x: -50 }), locks),
    /fuera del plano/,
  );
  const crossed = createElement("bad", "bar", "polygon", 420, 280, [
    [-0.5, -0.5],
    [0.5, 0.5],
    [0.5, -0.5],
    [-0.5, 0.25],
  ]);
  assert.match(validateVenue(addElement(initial, crossed), locks), /cruzar/);
});
test("serialización reproduce los mismos sectores y conserva compromisos individuales", () => {
  const event = initialEvents[0];
  const inventory = inventoryFor(event);
  const sectorCommitments = Object.fromEntries(
    inventory.map((s) => [s.id, { issued: s.issued, held: s.held }]),
  );
  const edited = JSON.parse(
    JSON.stringify({
      ...event,
      venuePlan: initial.plan,
      sectors: sectors.map((s, i) => ({
        ...s,
        capacity: s.capacity + (i ? 200 : 0),
      })),
      capacity: event.capacity + 200,
      sectorCommitments,
    }),
  );
  assert.deepEqual(loadVenue(edited, edited.sectors).plan, initial.plan);
  assert.deepEqual(
    inventoryFor(edited).map((s) => [s.issued, s.held]),
    inventory.map((s) => [s.issued, s.held]),
  );
});
test("libro DEMO concilia ventas, reservas, inventario y asistencia", () => {
  for (const event of initialEvents) {
    const inv = inventoryFor(event);
    const result = totals(ledgerFor([event]));
    assert.equal(result.paid, event.sold);
    assert.equal(result.cents, Math.round(event.revenue * 100));
    assert.equal(
      result.reserved,
      inv.reduce((sum, row) => sum + row.held, 0),
    );
    assert.equal(
      event.capacity,
      inv.reduce((sum, row) => sum + row.issued + row.held + row.available, 0),
    );
    assert.ok(inv.every((row) => row.available >= 0));
    assert.ok(accessFor(event, "Después").accepted <= event.sold);
  }
});
test("filtros, serie, comparación, anillo y CSV comparten el resultado", () => {
  const orders = ledgerFor(initialEvents);
  const filter = {
    ...emptySales,
    event: "vertice",
    sector: sectorKey("vertice", "sector-1"),
    state: "Pagado",
    month: "2026-11",
    method: "Tarjeta",
    query: "vértice",
  };
  const rows = selectOrders(orders, filter);
  const preceding = selectOrders(orders, {
    ...filter,
    month: previousMonth(filter.month),
  });
  assert.ok(rows.length > 0 && preceding.length > 0);
  assert.ok(
    rows.every(
      (row) =>
        row.eventId === "vertice" &&
        row.sectorId === "sector-1" &&
        row.state === "Pagado" &&
        row.method === "Tarjeta" &&
        row.date.startsWith("2026-11"),
    ),
  );
  const points = timeline(rows, filter.month, preceding);
  assert.equal(points.at(-1).value, totals(rows).cents);
  assert.equal(points.at(-1).compare, totals(preceding).cents);
  assert.equal(
    payments(rows).reduce((sum, row) => sum + row.cents, 0),
    totals(rows).cents,
  );
  const csv = salesCsv(rows);
  assert.equal(csv.length, rows.length + 1);
  assert.deepEqual(
    csv.slice(1).map((row) => row[0]),
    rows.map((row) => row.id),
  );
});

test("las propuestas requieren campos permitidos y aprobación explícita", () => {
  const draft = initialEvents[0];
  assert.equal(api.parseEventProposal({ name: "Nombre", capacity: 1 }), null);
  assert.equal(api.parseEventProposal({ slogan: " ".repeat(200) }), null);
  assert.equal(api.parseEventProposal({ name: "x".repeat(121) }), null);
  const edited = api.applyReviewedProposal(draft, { name: " Nombre ", slogan: "Idea" }, ["slogan"]);
  assert.deepEqual(edited, { ...draft, slogan: "Idea" });
});

test("un evento sin capacidad conserva inventario finito", () => {
  const event = { ...initialEvents[0], capacity: 0, sold: 0, revenue: 0, sectors: [] };
  assert.ok(inventoryFor(event).every((sector) => sector.issued === 0 && sector.available === 0));
  assert.deepEqual(ledgerFor([event]), []);
});

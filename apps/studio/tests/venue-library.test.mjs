import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
const { build } = createRequire(import.meta.resolve("vite"))("esbuild");
const result = await build({
  stdin: {
    contents: 'export * from "./src/venueLibrary"; export * from "./src/venue"; export { initialEvents } from "./src/data";',
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, platform: "node", format: "esm",
});
const api = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));

const location = { name: "Recinto de prueba", address: "Dirección de prueba", city: "Ayacucho", country: "Perú", source: "manual" };
const original = api.initialEvents[0];

test("valida coordenadas, persiste la asociación y genera el enlace sin clave", () => {
  assert.deepEqual(api.coordinates("", ""), {});
  assert.equal(api.coordinates("10", ""), null);
  assert.equal(api.coordinates("91", "20"), null);
  assert.equal(api.coordinates("0", "-181"), null);
  const position = api.coordinates("-13.16", "-74.22");
  const record = { id: "recinto-1", location: { ...location, ...position } };
  const event = { ...original, venueId: record.id, location: record.location };
  const recovered = JSON.parse(JSON.stringify({ record, event }));
  assert.equal(recovered.event.venueId, recovered.record.id);
  const route = new URL(api.directions(recovered.event.location));
  assert.equal(route.hostname, "www.google.com");
  assert.equal(route.searchParams.get("destination"), "-13.16,-74.22");
  assert.equal(route.searchParams.get("key"), null);
  assert.equal(new URL(api.directions({ ...location, placeId: "fixture" })).searchParams.get("destination_place_id"), "fixture");
});

test("reutiliza solo geometría, crea sectores nuevos y protege reservas explícitas e implícitas", () => {
  const plan = api.design("Arena", [{ id: "previous", name: "VIP", color: "#abcdef", price: 100, capacity: 400 }]);
  plan.elements.find((item) => item.kind === "sector").name = "VIP";
  const stored = api.reusablePlan({ ...original, venuePlan: plan });
  assert.notEqual(stored, plan);
  assert.equal(stored.elements.find((item) => item.kind === "sector").name, undefined);
  const draft = { ...original, id: "", sold: 0, revenue: 0, status: "Borrador", sectorCommitments: undefined };
  const imported = api.applyVenuePlan(draft, stored);
  assert.ok(imported);
  assert.equal(imported.sectors[0].capacity, 1);
  assert.equal(imported.sectors[0].price, 0);
  assert.notEqual(imported.sectors[0].id, "previous");
  assert.equal(stored.elements.find((item) => item.kind === "sector").id, "previous");
  assert.equal(api.applyVenuePlan(original, stored), undefined);
  assert.equal(api.applyVenuePlan({ ...draft, status: "En venta" }, stored), undefined);
  assert.equal(api.applyVenuePlan({ ...draft, sectorCommitments: { previous: { issued: 0, held: 1 } } }, stored), undefined);
});

test("Gemini recibe contexto confirmado, aforo referencial y límites explícitos", () => {
  assert.equal(api.confirmedVenueContext(original), "");
  const context = api.confirmedVenueContext({ ...original, location: { ...location, placeId: "fixture", latitude: -13.16, longitude: -74.22 } },
    { location, capacity: 1000, accesses: "Puerta norte", services: "Baños", notes: "a".repeat(900) });
  assert.match(context, /referencial registrada \(no autorizada\): 1000/);
  assert.match(context, /Puerta norte/);
  assert.match(context, /No inventes establecimientos/);
  assert.doesNotMatch(context, /fixture|-13\.16/);
  assert.ok(context.length <= 650);
});

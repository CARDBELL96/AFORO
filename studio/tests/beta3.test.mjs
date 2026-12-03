import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { createRequire } from "node:module";
import path from "node:path";

const { build } = createRequire(import.meta.resolve("vite"))("esbuild");
const { outputFiles } = await build({
  stdin: {
    contents: `
      export * from "./server/aiService";
      export * from "./server/aiController";
      export * from "./src/aiContracts";
      export * from "./src/eventProposal";
      export * from "./src/sales";
      export * from "./src/ledger";
      export { initialEvents } from "./src/data";
      export { materializeVenue } from "./src/pages/VenueIntelligence";
    `,
    resolveDir: path.resolve(import.meta.dirname, ".."),
  },
  bundle: true, write: false, platform: "node", format: "esm",
});
const api = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].text).toString("base64"));
const route = "/api/ai/events/refine";
const input = { version: 1, data: { brief: { concept: "Festival de jazz" }, field: "name", current: "" } };
const fixture = { mode: "test", generate: async () => ({ name: "Noches de jazz" }) };
const signal = () => new AbortController().signal;
const venue = { template: "Arena", distribution: "Sector junto al campo", sectors: [
  { name: "Campo", capacity: 100, price: 20, color: "#aabbcc" },
] };

test("servicio versionado distingue proveedor de prueba y configuración pendiente", async () => {
  const result = await api.generate(route, input, fixture, signal(), 100);
  assert.deepEqual(result, { version: 1, mode: "test", data: { name: "Noches de jazz" } });
  await assert.rejects(api.generate(route, input, undefined, signal(), 100), /not_configured/);
});

test("valida independientemente entrada, campos desconocidos y respuesta malformada", async () => {
  await assert.rejects(api.generate(route, { ...input, extra: true }, fixture, signal(), 100), /invalid_input/);
  for (const value of [null, [], { name: "<b>Nombre</b>" }, { name: "Idea", sold: 100 }, { slogan: "Otro campo" }]) {
    const provider = { ...fixture, generate: async () => value };
    await assert.rejects(api.generate(route, input, provider, signal(), 100), /invalid_response/);
  }
});

test("timeout, cancelación y fallo del proveedor devuelven códigos distintos", async () => {
  const pending = { ...fixture, generate: () => new Promise(() => {}) };
  // AbortSignal.timeout usa temporizador sin referencia propia.
  const keepAlive = setTimeout(() => {}, 1000);
  try {
    await assert.rejects(api.generate(route, input, pending, signal(), 10), /timeout/);
    const controller = new AbortController();
    const operation = api.generate(route, input, pending, controller.signal, 100);
    controller.abort();
    await assert.rejects(operation, /cancelled/);
    await assert.rejects(api.generate(route, input, {
      ...fixture, generate: async () => { throw new Error("respuesta privada"); },
    }, signal(), 100), /provider_unavailable/);
  } finally { clearTimeout(keepAlive); }
});

test("controlador devuelve estado, respuesta versionada, límite y restricción de origen", async () => {
  const controller = api.createAIController(fixture, { timeout: 100, perMinute: 1, concurrent: 1, bytes: 2048 });
  const invoke = async (url, method, body, origin = "http://localhost:5175", contentType = "application/json") => {
    const request = {
      url, method, headers: { host: "localhost:5175", origin, "content-type": contentType },
      async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(body)); },
    };
    const response = new EventEmitter();
    response.writeHead = (status) => { response.status = status; };
    response.end = (raw) => { response.body = JSON.parse(raw); };
    await controller(request, response, () => assert.fail("API derivada a Vite"));
    return [response.status, response.body];
  };
  assert.deepEqual(await invoke("/api/ai/status", "GET"), [200, { version: 1, mode: "test" }]);
  assert.equal((await invoke(route, "POST", input, "http://otro.test"))[0], 403);
  assert.equal((await invoke(route, "POST", input, undefined, "application/json; charset=utf-8"))[0], 200);
  assert.deepEqual(await invoke(route, "POST", input), [429, { version: 1, error: "local_limit" }]);
});

test("protege inventario y exige conciliar capacidad con lo solicitado", async () => {
  const request = { version: 1, data: { template: "Arena", capacity: 101, dimensions: "", category: "", sectors: "", preferences: "" } };
  await assert.rejects(api.generate("/api/ai/venues/suggest", request, {
    ...fixture, generate: async () => venue,
  }, signal(), 100), /invalid_response/);
  assert.ok(api.materializeVenue(venue, {}));
  assert.equal(api.materializeVenue(venue, { a: { issued: 0, held: 1 } }), undefined);
  assert.equal(api.materializeVenue(venue, { a: { issued: 1, held: 0 } }), undefined);
});

test("eventos antiguos y propuestas seleccionadas sobreviven el mismo ciclo JSON de persistencia", () => {
  const [legacy, other] = JSON.parse(JSON.stringify(api.initialEvents));
  assert.equal(api.eventFieldValue(legacy, "primaryColor"), "");
  const customized = api.applyReviewedProposal(legacy, { primaryColor: "#ff0000", slogan: "Jazz en vivo", name: "Cambio" }, ["primaryColor", "slogan"]);
  const [saved, untouched] = JSON.parse(JSON.stringify([customized, other]));
  assert.equal(saved.name, legacy.name);
  assert.equal(saved.identity.primaryColor, "#ff0000");
  assert.equal(saved.slogan, "Jazz en vivo");
  assert.deepEqual(untouched, other);
  assert.equal(legacy.identity, undefined);
});

test("contexto comercial respeta filtros, agregados y privacidad", () => {
  const [event] = api.initialEvents;
  const rows = api.selectOrders(api.ledgerFor([event]), { ...api.emptySales, state: "Pagado" });
  const scope = api.inventoryFor(event).map((sector) => ({ ...sector, key: api.sectorKey(event.id, sector.id) }));
  const context = api.salesAIContext(rows, scope, "");
  assert.ok(api.valid(api.contracts["/api/ai/sales/insights"].input, context));
  assert.equal(context.revenueCents, Math.round(event.revenue * 100));
  assert.equal(context.paid, event.sold);
  assert.equal(context.reserved, 0);
  assert.equal(context.methods.reduce((sum, method) => sum + method.cents, 0), context.revenueCents);
  assert.ok(!JSON.stringify(context).includes(rows[0].buyer));
  assert.ok(!JSON.stringify(context).includes(event.name));
});

test("adaptador Gemini interpreta JSON estructurado y clasifica errores del proveedor", async (t) => {
  const adapter = api.geminiProvider("models/test-model", "fixture-key");
  const schema = api.outputFor(route, input.data);
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent");
    assert.equal(options.headers["x-goog-api-key"], "fixture-key");
    assert.equal(options.signal.aborted, false);
    assert.deepEqual(JSON.parse(options.body).generationConfig.responseJsonSchema, schema);
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"name":"Jazz"}' }] } }] });
  });
  assert.deepEqual(await adapter.generate("Brief ficticio", schema, signal()), { name: "Jazz" });
  for (const [status, code] of [[403, "provider_auth"], [429, "provider_quota"], [404, "provider_model"], [503, "provider_unavailable"]]) {
    mock.mock.mockImplementationOnce(async () => new Response("", { status }));
    await assert.rejects(adapter.generate("", schema, signal()), { code });
  }
  mock.mock.mockImplementationOnce(async () => Response.json({ candidates: [] }));
  await assert.rejects(adapter.generate("", schema, signal()), /invalid_response/);
});

test("el recinto Festival materializa los tres sectores del escenario universitario", () => {
  const suggested = {
    template: "Festival",
    distribution: "Explanadas separadas",
    sectors: [1200, 500, 300].map((capacity, i) => ({
      name: ["General", "Preferencial", "VIP"][i], capacity, price: [80, 150, 280][i], color: "#aabbcc",
    })),
  };
  const plan = api.materializeVenue(suggested, {});
  assert.ok(plan);
  assert.equal(plan.plan.template, "Festival");
  assert.equal(plan.sectors.reduce((sum, sector) => sum + sector.capacity, 0), 2000);
  assert.deepEqual(plan.sectors.map(({ price }) => price), [80, 150, 280]);
});

test("RC1 transfiere y recupera los 15 campos sin crear datos operativos", () => {
  const event = { ...api.initialEvents[0], id: "", place: "", date: "", sold: 0, revenue: 0 };
  const proposal = {
    name: "Qallariy: Awqaq Festival", slogan: "Andes eléctricos", description: "Festival nocturno de electrónica andina.",
    shortDescription: "Melodic techno y electrónica experimental.", artDirection: "Geometría andina en contraste nocturno.",
    primaryColor: "#0B061A", secondaryColor: "#4B1FA2", accentColor: "#F0C656", typography: "Inter",
    composition: "centrado", photoDirection: "Luces rasantes", coverTreatment: "alto contraste",
    bannerTreatment: "monocromo", promotionalCopy: "Una noche de frecuencias andinas", commercialStrategy: "Comunicar por sectores.",
  };
  const fields = api.proposalGroups.flatMap(({ fields }) => fields);
  assert.equal(new Set(fields).size, 15);
  const brief = { location: "Ayacucho, Perú", category: "Electrónica andina", capacity: 3000 };
  const next = api.acceptEventProposal(event, proposal, fields, brief);
  const recovered = JSON.parse(JSON.stringify({ event: next, step: 2, mode: "intelligence" })).event;
  assert.deepEqual(Object.fromEntries(fields.map((key) => [key, api.eventFieldValue(recovered, key)])), proposal);
  assert.equal(recovered.capacity, 3000);
  assert.equal(recovered.place, brief.location);
  assert.equal(recovered.date, "");
  assert.equal(recovered.sectorCommitments, event.sectorCommitments);
  assert.deepEqual(recovered.proposedPalette, { primaryColor: "#0B061A", secondaryColor: "#4B1FA2", accentColor: "#F0C656" });
  const partial = api.acceptEventProposal({ ...event, place: "Otra ciudad" }, proposal, ["slogan"], brief);
  assert.equal(partial.name, event.name);
  assert.equal(partial.place, "Otra ciudad");
  assert.equal(partial.identity, undefined);
  assert.equal(partial.proposedPalette, undefined);
  assert.equal(partial.slogan, proposal.slogan);
  assert.equal(api.acceptEventProposal(event, { ...proposal, primaryColor: "rojo" }, fields, brief), event);
  const committed = { ...api.initialEvents[0], sectorCommitments: { a: { issued: 1, held: 1 } } };
  const reviewed = api.acceptEventProposal(committed, proposal, fields, brief);
  assert.equal(reviewed.capacity, committed.capacity);
  assert.equal(reviewed.sold, committed.sold);
  assert.equal(reviewed.sectorCommitments, committed.sectorCommitments);
});

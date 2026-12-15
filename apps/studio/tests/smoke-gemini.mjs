import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { build } = createRequire(import.meta.resolve("vite"))("esbuild");
const bundle = await build({
  stdin: {
    contents: 'export * from "./src/eventProposal"; export { initialEvents } from "./src/data"; export { materializeVenue } from "./src/pages/VenueIntelligence";',
    resolveDir: fileURLToPath(new URL("../", import.meta.url)),
  },
  bundle: true, write: false, platform: "node", format: "esm",
});
const domain = await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));

const base = "http://127.0.0.1:5175";
const rc1 = process.argv.includes("--rc1");
const brief = rc1 ? {
  concept: "Qallariy: Awqaq Festival. Festival nocturno de música electrónica en Ayacucho, Perú, que fusiona sonidos andinos con melodic techno y electrónica experimental. Aforo referencial de 3000 asistentes. General: 1800, Preferencial: 800, VIP: 400. Paleta de referencia #0B061A, #4B1FA2, #F0C656.",
  category: "Electrónica andina", location: "Ayacucho, Perú", capacity: 3000,
} : {
  concept: "Festival nocturno de música alternativa en Ayacucho, Perú, para jóvenes de 18 a 35 años. Estética underground, cinematográfica y futurista. Aforo referencial 2000. Sectores General, Preferencial y VIP.",
};
const status = await fetch(base + "/api/ai/status", { signal: AbortSignal.timeout(5000) });
const info = await status.json();
console.log("status", status.status, JSON.stringify(info));
if (status.status !== 200 || info.version !== 1 || info.mode !== "generative") {
  throw new Error("Se requiere la API local de AFORO configurada en modo generative.");
}
async function run(route, data) {
  const response = await fetch(base + "/api/ai/" + route, {
    method: "POST",
    headers: { origin: base, "content-type": "application/json" },
    body: JSON.stringify({ version: 1, data }),
    signal: AbortSignal.timeout(130000),
  });
  const result = await response.json();
  if (!response.ok || result.mode !== "generative") {
    console.log(route, response.status, result.error ?? "unexpected_mode");
    process.exitCode = 1;
  } else {
    console.log(route, response.status, JSON.stringify({
      mode: result.mode,
      fields: Object.keys(result.data),
      example: result.data.name ?? result.data.slogan,
      sectors: result.data.sectors?.map(({ name, capacity, price }) => ({ name, capacity, price })),
      observations: result.data.observations?.length,
    }));
    return result.data;
  }
}
const proposal = await run("events/proposal", brief);
if (proposal) {
  if (rc1) {
    const draft = { ...domain.initialEvents[0], id: "", place: "", date: "", sold: 0, revenue: 0 };
    const fields = domain.proposalGroups.flatMap((group) => group.fields);
    const next = domain.acceptEventProposal(draft, proposal, fields, brief);
    const recovered = JSON.parse(JSON.stringify({ event: next, step: 2 })).event;
    assert.equal(fields.length, 15);
    for (const field of fields) assert.equal(domain.eventFieldValue(recovered, field), proposal[field].trim());
    assert.equal(recovered.place, "Ayacucho, Perú");
    assert.equal(recovered.capacity, 3000);
    assert.equal(recovered.date, "");
    console.log("RC1: 15 campos recuperados y datos de producción conservados");
  }
  const refinement = await run("events/refine", { brief, field: "slogan", current: proposal.slogan });
  if (refinement) {
    const event = domain.initialEvents[0];
    const edited = refinement.slogan.slice(0, 148).trimEnd() + " · edición";
    const reviewed = domain.applyReviewedProposal(event, { ...proposal, slogan: edited }, ["slogan", "accentColor"]);
    assert.deepEqual(JSON.parse(JSON.stringify(reviewed)), {
      ...event, slogan: edited, identity: { ...event.identity, accentColor: proposal.accentColor },
    });
    console.log("revisión parcial y round-trip JSON: correctos");
  }
}
const venue = await run("venues/suggest", {
  template: "Festival", capacity: rc1 ? 3000 : 2000, dimensions: "", category: "Música alternativa",
  sectors: "General, Preferencial, VIP", preferences: rc1 ? "Distribución solicitada: General 1800, Preferencial 800, VIP 400" : "Festival nocturno referencial",
});
if (venue) {
  if (rc1) assert.equal(venue.sectors.reduce((total, sector) => total + sector.capacity, 0), 3000);
  assert.ok(domain.materializeVenue(venue, {}), "La sugerencia debe materializarse sin solapamientos incompatibles");
  assert.equal(domain.materializeVenue(venue, { committed: { issued: 1, held: 0 } }), undefined);
  console.log("materialización SVG y protección de compromisos: correctas");
}
const rejected = await fetch(base + "/api/ai/status", { headers: { origin: "http://localhost:9876" } });
assert.equal(rejected.status, 403);
console.log("origen ajeno: HTTP 403");
await run("sales/insights", {
  demo: "DEMO", revenueCents: 200000, paid: 20, reserved: 2, issued: 20, capacity: 2000, occupancy: 1,
  sectors: [{ label: "Sector 1", cents: 200000, paid: 20, reserved: 2, capacity: 2000 }],
  timeline: [{ label: "2026-11", cents: 200000 }], methods: [{ method: "Tarjeta", cents: 200000 }],
});

import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const { build } = createRequire(import.meta.resolve("vite"))("esbuild");
const { outputFiles } = await build({
  stdin: {
    contents: `
      import React from "react";
      import { renderToString } from "react-dom/server";
      import Builder from "./src/pages/Builder";
      export { initialEvents } from "./src/data";
      export { applyReviewedProposal } from "./src/eventProposal";
      export const render = () => renderToString(
        React.createElement(Builder, { onSave() {}, onBack() {} })
      );
    `,
    resolveDir: process.cwd(),
  },
  jsx: "automatic", bundle: true, write: false, platform: "node", format: "cjs",
});
const compiled = { exports: {} };
new Function("require", "module", "exports", outputFiles[0].text)(
  createRequire(import.meta.url), compiled, compiled.exports,
);
const api = compiled.exports;

test("un evento nuevo ofrece ambas modalidades antes de entrar al asistente", () => {
  const html = api.render();
  assert.match(html, /¿Cómo quieres empezar\?/);
  assert.match(html, /Crear con Intelligence/);
  assert.match(html, /Crear manualmente/);
  assert.doesNotMatch(html, /aria-label="Etapas"/);
});

test("ambas modalidades recuperan el mismo borrador y conservan la aplicación parcial", (t) => {
  const event = { ...api.initialEvents[0], description: "Descripción original" };
  const accepted = api.applyReviewedProposal(event, { name: "No seleccionado", slogan: "Edición de prueba" }, ["slogan"]);
  assert.deepEqual(accepted, { ...event, slogan: "Edición de prueba" });
  let mode = "manual";
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem(key) {
      return key === "aforo-builder-new" ? JSON.stringify({ event: accepted, step: 0, mode }) : null;
    } },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });

  let html = api.render();
  assert.match(html, /aria-pressed="true"[^>]*>.*Manual/);
  assert.match(html, /Descripción original/);
  assert.doesNotMatch(html, /Describe tu evento/);
  mode = "intelligence";
  html = api.render();
  assert.match(html, /Describe tu evento/);
  assert.match(html, /Festival alternativo/);
  assert.match(html, /aria-current="step"/);
  assert.doesNotMatch(html, /Descripción original/);
  mode = "manual";
  assert.match(api.render(), /Descripción original/);
});

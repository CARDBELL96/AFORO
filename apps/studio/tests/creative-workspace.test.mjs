import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const read = (rel) => readFileSync(resolve(root, rel), "utf8");

test("artistic-identity define 8 familias declarativas y transparencia honesta de proveedor visual", () => {
  const src = read("src/lib/artistic-identity.ts");
  for (const family of [
    "urbana",
    "electronica",
    "alternativa",
    "andina",
    "tropical",
    "acustica",
    "cultural",
    "festival",
  ]) {
    assert.match(src, new RegExp(`id:\\s*"${family}"`), `Falta la familia artística ${family}`);
  }
  assert.match(src, /supportsImageGeneration:\s*false/);
  assert.match(src, /gemini-3\.1-flash-lite/);
  assert.match(src, /accessibleInkOn/);
  assert.doesNotMatch(src, /dangerouslySetInnerHTML/);
});

test("media.tsx renderiza composiciones declarativas diferenciadas por familia y formato cover/banner", () => {
  const src = read("src/media.tsx");
  assert.match(src, /DeclarativeArtwork/);
  assert.match(src, /family\?: ArtisticFamilyId/);
  assert.match(src, /adjustment\?: PhotoAdjustment/);
  assert.match(src, /data-art-family=/);
  assert.match(src, /resolveArtisticFamily/);
  assert.doesNotMatch(src, /dangerouslySetInnerHTML/);
});

test("EventIdentity soporta 5 formatos de vista previa, 8 familias, ajustes fotográficos y aviso honesto", () => {
  const src = read("src/pages/EventIdentity.tsx");
  for (const format of ["desktop", "mobile", "card", "ticket", "og"]) {
    assert.match(src, new RegExp(`${format}:\\s*"`));
  }
  assert.match(src, /VISUAL_PROVIDER_CAPABILITY\.disclosure/);
  assert.match(src, /PhotoAdjustment/);
  assert.match(src, /overlay/);
  assert.match(src, /contrast/);
  assert.doesNotMatch(src, /dangerouslySetInnerHTML/);
});

test("EventIntelligence implementa Creative Workspace con 4 etapas, comparación, refinamiento, historial y reversión", () => {
  const src = read("src/pages/EventIntelligence.tsx");
  assert.match(src, /Creative Workspace/);
  assert.match(src, /01 Concepto/);
  assert.match(src, /02 Identidad/);
  assert.match(src, /03 Refinamiento/);
  assert.match(src, /04 Aprobación/);
  assert.match(src, /compareMode/);
  assert.match(src, /Propuesta editada/);
  assert.match(src, /Propuesta generada/);
  assert.match(src, /Borrador actual/);
  assert.match(src, /refineInstruction/);
  assert.match(src, /Deshacer aplicación/);
  assert.match(src, /Aplicar propuesta completa/);
  assert.match(src, /Confirmar aplicación/);
  assert.match(src, /data-ai-state/);
  assert.doesNotMatch(src, /dangerouslySetInnerHTML/);
});

test("creative-workspace.css respeta prefers-reduced-motion y está importado en main.tsx", () => {
  const css = read("src/styles/creative-workspace.css");
  const main = read("src/main.tsx");
  assert.match(main, /styles\/creative-workspace\.css/);
  assert.match(css, /prefers-reduced-motion:\s*no-preference/);
});

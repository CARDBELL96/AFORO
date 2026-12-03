import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const read = (rel) => readFileSync(resolve(root, rel), "utf8");

test("AccountMenu separa visualmente Cambiar cuenta y Cerrar sesión con popover accesible", () => {
  const src = read("src/components/AccountMenu.tsx");
  assert.match(src, /popover="auto"/);
  assert.match(src, /focusgroup:\s*"menu nomemory"/);
  assert.match(src, /Cambiar cuenta/);
  assert.match(src, /Cerrar sesión/);
  assert.doesNotMatch(src, /Cambiar cuenta o cerrar sesión/);
  assert.match(src, /account-menu-danger/);
});

test("App integra AccountMenu superior e inferior y TeamManagement dentro del shell", () => {
  const src = read("src/App.tsx");
  assert.match(src, /placement="topbar"/);
  assert.match(src, /placement="sidebar"/);
  assert.match(src, /<TeamManagement/);
  assert.doesNotMatch(src, /studio-account-menu/);
});

test("TeamManagement usa endpoints reales y confirmación accesible con dialog", () => {
  const src = read("src/pages/TeamManagement.tsx");
  assert.match(src, /\/studio\/team/);
  assert.match(src, /\/studio\/team\/status/);
  assert.match(src, /\/studio\/assignments/);
  assert.match(src, /<dialog/);
  assert.doesNotMatch(src, /window\.confirm/);
});

test("OrganizationSettings incluye navegación interna, previsualización y carga estilizada", () => {
  const src = read("src/pages/OrganizationSettings.tsx");
  assert.match(src, /role="tablist"/);
  assert.match(src, /Identidad visual/);
  assert.match(src, /Cuenta y entorno/);
  assert.match(src, /URL\.createObjectURL/);
  assert.match(src, /\/studio\/settings/);
  assert.match(src, /sr-only-input/);
});

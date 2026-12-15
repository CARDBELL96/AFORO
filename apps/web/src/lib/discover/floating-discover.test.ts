import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readSrc = (rel: string) => readFileSync(resolve(import.meta.dirname, '../../', rel), 'utf8');

test('037 Floating Discover: elimina bloques inline en Home y Events y monta FloatingDiscover global en App', () => {
  const home = readSrc('pages/Home.tsx');
  const events = readSrc('pages/Events.tsx');
  const app = readSrc('App.tsx');

  assert.doesNotMatch(home, /DiscoverBar/);
  assert.doesNotMatch(events, /DiscoverBar/);
  assert.match(app, /import \{ FloatingDiscover \} from '\.\/components\/FloatingDiscover'/);
  assert.match(app, /<FloatingDiscover suppressed=\{suppressDiscover\} \/>/);
  assert.match(app, /ticketsOpen \|\| cartOpen \|\| searchOpen \|\| quickEvent \|\| prompt \|\| route\.name === 'checkout'/);
});

test('037 Floating Discover: launcher ligero usa React.lazy, 4 estados, no auto-abre y limpia al cambiar sesión', () => {
  const launcher = readSrc('components/FloatingDiscover.tsx');
  assert.match(launcher, /lazy\(\(\) =>\s*import\('\.\/FloatingDiscoverWidget'\)/);
  assert.match(launcher, /useState<FloatingDiscoverState>\('closed'\)/);
  assert.match(launcher, /'closed' \| 'minimized' \| 'open' \| 'expanded'/);
  assert.match(launcher, /const ownerKey = profile\?\.id \?\? 'guest'/);
  assert.match(launcher, /setSessionResetKey/);
  assert.doesNotMatch(launcher, /localStorage/);
  assert.doesNotMatch(launcher, /lib\/discover\/client/);
});

test('037 Floating Discover: widget soporta filtros visuales, visualViewport, botón Atrás, cancelación y sin localStorage', () => {
  const widget = readSrc('components/FloatingDiscoverWidget.tsx');
  assert.match(widget, /Filtrar por ubicación/);
  assert.match(widget, /Filtrar por presupuesto/);
  assert.match(widget, /Filtrar por género/);
  assert.match(widget, /Filtrar por fecha/);
  assert.match(widget, /visualViewport/);
  assert.match(widget, /popstate/);
  assert.match(widget, /Escape/);
  assert.match(widget, /AbortController/);
  assert.match(widget, /Nueva conversación/);
  assert.doesNotMatch(widget, /localStorage/);
});

test('037 Floating Discover: CSS respeta safe-area, prefers-reduced-motion y no oculta bugs con overflow-x: hidden', () => {
  const css = readSrc('styles/floating-discover.css');
  const indexCss = readSrc('styles/index.css');
  assert.match(indexCss, /floating-discover\.css/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(css, /env\(safe-area-inset-top/);
  assert.match(css, /prefers-reduced-motion:\s*no-preference/);
  assert.match(css, /width:\s*400px/);
  assert.doesNotMatch(css, /overflow-x:\s*hidden/);
});

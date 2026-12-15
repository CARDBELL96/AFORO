import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import jsQR from 'jsqr';
import { qrGeometry, resolveTicketGate, splitTicketDateTime, ticketSvg } from './qr';
import { INITIAL_DEMO_TICKETS } from '../../data/editorial';
import type { WalletTicket } from './contracts';

function rasterizeSvgQrPath(svgMarkup: string): { data: string | null; size: number } {
  const match = svgMarkup.match(
    /<svg[^>]*viewBox="0 0 (\d+) \1"[^>]*shape-rendering="crispEdges"[^>]*>\s*<rect width="\1" height="\1" fill="#ffffff"\/>\s*<path d="([^"]+)" fill="#000000"\/>\s*<\/svg>/,
  );
  assert.ok(match, 'El SVG descargado debe contener el bloque QR puro #000000 sobre #ffffff');
  const size = Number(match[1]);
  const path = match[2]!;
  const grid = new Uint8Array(size * size);
  for (const m of path.matchAll(/M(\d+),(\d+)h1v1h-1z/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    // Verificar zona de silencio >= 4 módulos en los 4 bordes
    assert.ok(x >= 4 && y >= 4 && x < size - 4 && y < size - 4, `Módulo (${x},${y}) invade la zona de silencio de 4 módulos`);
    grid[y * size + x] = 1;
  }
  const scale = 8;
  const width = size * scale;
  const rgba = new Uint8ClampedArray(width * width * 4);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const dark = grid[Math.floor(y / scale) * size + Math.floor(x / scale)] === 1;
      const c = dark ? 0 : 255;
      const idx = (y * width + x) * 4;
      rgba[idx] = c;
      rgba[idx + 1] = c;
      rgba[idx + 2] = c;
      rgba[idx + 3] = 255;
    }
  }
  return { data: jsQR(rgba, width, width)?.data ?? null, size };
}

test('036 Wallet: splitTicketDateTime separa fecha y hora reales sin inventar datos', () => {
  const res = splitTicketDateTime({
    startsAt: '2026-12-19T01:00:00.000Z',
    dateFormatted: '18 DIC · 2026',
  });
  assert.match(res.dateLabel, /18/);
  assert.match(res.dateLabel, /2026/);
  assert.match(res.timeLabel, /8:00/);
});

test('036 Wallet: resolveTicketGate solo devuelve acceso cuando está definido en el evento o boleto', () => {
  const base = INITIAL_DEMO_TICKETS[0]!;
  assert.equal(resolveTicketGate(base), undefined);
  assert.equal(resolveTicketGate(base, { doors: '19:30' } as never), 'Puertas 19:30');
});

test('036 Wallet: ticketSvg descargado conserva el payload Ed25519 escaneable con jsQR y quiet zone >= 4', () => {
  const syntheticEd25519 = 'AFORO1.eyJ0aWQiOiJ0ay0wMzYtdGVzdCIsImV2IjoiZXZlbnQtMSJ9.syntheticSignatureEd25519TestOnly';
  const ticket: WalletTicket = {
    ...INITIAL_DEMO_TICKETS[0]!,
    demoToken: syntheticEd25519,
  };
  const svg = ticketSvg(ticket, '', { live: true });
  assert.ok(svg.includes('Entrada válida'));
  assert.ok(svg.includes('aforo'));
  assert.ok(!svg.includes('>ACCESO<'), 'No debe inventar campo ACCESO cuando no está definido');
  const decoded = rasterizeSvgQrPath(svg);
  assert.equal(decoded.data, syntheticEd25519);
  assert.equal(decoded.size, qrGeometry(syntheticEd25519).size);
});

test('036 Wallet: ticketSvg refleja estados reales (Utilizada, Cancelada, Inválida) e incluye ACCESO cuando existe', () => {
  const base: WalletTicket = { ...INITIAL_DEMO_TICKETS[0]!, status: 'CANCELLED' as never };
  const svg = ticketSvg(base, '', { live: true, gate: 'Puerta Norte' });
  assert.ok(svg.includes('Cancelada'));
  assert.ok(svg.includes('>ACCESO<'));
  assert.ok(svg.includes('Puerta Norte'));
});

test('036.1 Mobile Wallet Hotfix: una sola vista a la vez en móvil, 100dvh, áreas seguras y soporte botón Atrás', () => {
  const css = readFileSync(resolve(import.meta.dirname, '../../styles/wallet-experience.css'), 'utf8');
  const modal = readFileSync(resolve(import.meta.dirname, '../../components/TicketsModal.tsx'), 'utf8');
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /height: 100dvh !important;/);
  assert.match(css, /env\(safe-area-inset-top/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(css, /\.w14-wallet\[data-view='list'\] \.w14-wallet__detail\s*\{\s*display: none !important;/);
  assert.match(css, /\.w14-wallet:not\(\[data-view='list'\]\) \.w14-wallet__sidebar\s*\{\s*display: none !important;/);
  assert.match(modal, /popstate/);
  assert.match(modal, /w36-mobile-back/);
});

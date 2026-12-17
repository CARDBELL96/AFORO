import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLauncherPlacement,
  DEFAULT_LAUNCHER_PREFERENCE,
  MIN_TOUCH_TARGET_PX,
  rectsOverlap,
  snapToNearestEdge,
  type RectLike,
  type ViewportMetrics,
} from './launcher-position';

const baseViewport = (width: number, height: number, extra: Partial<ViewportMetrics> = {}): ViewportMetrics => ({
  width,
  height,
  offsetTop: 0,
  offsetLeft: 0,
  safeTop: 0,
  safeBottom: 0,
  safeLeft: 0,
  safeRight: 0,
  virtualKeyboardOpen: false,
  ...extra,
});

const defaultSize = { pillWidth: 214, pillHeight: 54, compactSize: 52 };

test('045 Discover Smart Positioning: reposiciona por encima de .mobilebar en móvil en modo circular >= 44x44 sin solapar', () => {
  const mobileBar: RectLike = { top: 772, bottom: 844, left: 0, right: 390, width: 390, height: 72 };
  const placement = computeLauncherPlacement({
    viewport: baseViewport(390, 844),
    launcherSize: defaultSize,
    preference: DEFAULT_LAUNCHER_PREFERENCE,
    obstacles: [mobileBar],
    topChromeBottom: 64,
    hasBottomBar: true,
    hasBlockingOverlay: false,
  });

  assert.equal(placement.hidden, false);
  assert.equal(placement.compact, true);
  assert.equal(placement.reason, 'above-bottom-bar');
  assert.ok(placement.width >= MIN_TOUCH_TARGET_PX && placement.height >= MIN_TOUCH_TARGET_PX);
  assert.ok(placement.y + placement.height <= mobileBar.top - 12);

  const launcherRect: RectLike = {
    left: placement.x,
    top: placement.y,
    right: placement.x + placement.width,
    bottom: placement.y + placement.height,
    width: placement.width,
    height: placement.height,
  };
  assert.equal(rectsOverlap(launcherRect, mobileBar), false);
});

test('045 Discover Smart Positioning: funciona en todos los anchos móviles (320, 360, 375, 390, 414, 430) con barra de compra', () => {
  for (const width of [320, 360, 375, 390, 414, 430]) {
    const height = 740;
    const mobileBar: RectLike = { top: height - 72, bottom: height, left: 0, right: width, width, height: 72 };
    const placement = computeLauncherPlacement({
      viewport: baseViewport(width, height, { safeBottom: 16 }),
      launcherSize: defaultSize,
      preference: DEFAULT_LAUNCHER_PREFERENCE,
      obstacles: [mobileBar],
      topChromeBottom: 60,
      hasBottomBar: true,
      hasBlockingOverlay: false,
    });

    assert.equal(placement.hidden, false, `width=${width}`);
    assert.equal(placement.compact, true, `width=${width}`);
    assert.ok(placement.width >= 44 && placement.height >= 44, `width=${width}`);
    assert.ok(placement.y + placement.height <= mobileBar.top - 12, `width=${width}`);
    assert.ok(placement.x >= 0 && placement.x + placement.width <= width, `width=${width}`);
  }
});

test('045 Discover Smart Positioning: en desktop sin barra inferior mantiene pill completo en borde preferido', () => {
  const placement = computeLauncherPlacement({
    viewport: baseViewport(1440, 900),
    launcherSize: defaultSize,
    preference: DEFAULT_LAUNCHER_PREFERENCE,
    obstacles: [],
    topChromeBottom: 72,
    hasBottomBar: false,
    hasBlockingOverlay: false,
  });

  assert.equal(placement.hidden, false);
  assert.equal(placement.compact, false);
  assert.equal(placement.edge, 'right');
  assert.equal(placement.reason, 'normal');
  assert.equal(placement.x, 1440 - 20 - defaultSize.pillWidth);
});

test('045 Discover Smart Positioning: oculta temporalmente ante overlay bloqueante, teclado virtual o sin espacio seguro', () => {
  const byOverlay = computeLauncherPlacement({
    viewport: baseViewport(390, 844),
    launcherSize: defaultSize,
    preference: { edge: 'left', yRatio: 0.4 },
    obstacles: [],
    topChromeBottom: 64,
    hasBottomBar: false,
    hasBlockingOverlay: true,
  });
  assert.equal(byOverlay.hidden, true);
  assert.equal(byOverlay.reason, 'hidden-overlay');
  assert.equal(byOverlay.edge, 'left');

  const byKeyboard = computeLauncherPlacement({
    viewport: baseViewport(390, 420, { virtualKeyboardOpen: true }),
    launcherSize: defaultSize,
    preference: DEFAULT_LAUNCHER_PREFERENCE,
    obstacles: [],
    topChromeBottom: 64,
    hasBottomBar: false,
    hasBlockingOverlay: false,
  });
  assert.equal(byKeyboard.hidden, true);
  assert.equal(byKeyboard.reason, 'hidden-keyboard');

  const noSpace = computeLauncherPlacement({
    viewport: baseViewport(568, 170),
    launcherSize: defaultSize,
    preference: DEFAULT_LAUNCHER_PREFERENCE,
    obstacles: [{ top: 100, bottom: 170, left: 0, right: 568, width: 568, height: 70 }],
    topChromeBottom: 64,
    hasBottomBar: true,
    hasBlockingOverlay: false,
  });
  assert.equal(noSpace.hidden, true);
  assert.equal(noSpace.reason, 'hidden-no-safe-space');
});

test('045 Discover Smart Positioning: snapToNearestEdge acopla al borde izquierdo/derecho y conserva proporción vertical', () => {
  const vp = baseViewport(390, 844);
  const leftSnap = snapToNearestEdge(40, 300, 52, vp, 76, 700);
  assert.equal(leftSnap.edge, 'left');
  assert.ok(leftSnap.yRatio > 0.3 && leftSnap.yRatio < 0.4);

  const rightSnap = snapToNearestEdge(310, 680, 52, vp, 76, 700);
  assert.equal(rightSnap.edge, 'right');
  assert.ok(rightSnap.yRatio > 0.95);
});

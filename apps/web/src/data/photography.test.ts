import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EVENTS, type AforoEvent } from './events';
import { EVENT_PHOTOGRAPHY } from './photography';
import { selectFeaturedEvent } from '../lib/hero';

const root = path.resolve(import.meta.dirname, '../../../..');
const evidence = path.join(root, 'specs/003-demo-catalog-visual-refinement/evidence/photographic-refinement');
const publicDir = path.join(root, 'apps/web/public');
const before = JSON.parse(fs.readFileSync(path.join(evidence, 'before-events.json'), 'utf8')) as AforoEvent[];
interface PhotoRecord {
  slug: string; eventId: string; author: string; source: string; original: string;
  license: string; licenseUrl: string; adaptationLicense: string; kind: string; changes: string;
  variants: { file: string; width: number; height: number; bytes: number; sha256: string }[];
}
const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'img/events/photography/final-manifest.json'), 'utf8')) as PhotoRecord[];

test('F2.1: conserva exactamente los veinte artistas, datos y recursos SVG aprobados', () => {
  assert.equal(EVENTS.length, 20);
  EVENTS.forEach((event, index) => {
    const { image, startsAt, ...data } = event;
    const { image: previousImage, startsAt: _previousStartsAt, ...previousData } = before[index]!;
    assert.deepEqual(data, previousData);
    assert.ok(startsAt >= '2026-12-15T00:00:00-05:00');
    const { photography: _photo, ...fallback } = image;
    assert.deepEqual(fallback, previousImage);
  });
  assert.equal(selectFeaturedEvent(EVENTS, new Date('2026-11-20T12:00:00-05:00'))?.artist, 'The 1975');
});

test('F2.1: inventario verificable de veinte fotos, licencia, autor, modificaciones y ShareAlike conservados', () => {
  assert.equal(manifest.length, 20);
  assert.equal(Object.keys(EVENT_PHOTOGRAPHY).length, 20);
  assert.equal(manifest.filter((photo) => photo.kind === 'artist').length, 14);
  assert.equal(manifest.filter((photo) => photo.kind === 'environment').length, 6);
  for (const photo of manifest) {
    const event = EVENTS.find((e) => e.slug === photo.slug)!;
    const credit = event.image.photography!.credit;
    assert.equal(photo.eventId, event.id);
    assert.ok(/^CC BY(?:-SA)? (?:2\.0|3\.0|4\.0)$/.test(photo.license));
    assert.ok(photo.source.startsWith('https://commons.wikimedia.org/wiki/'));
    assert.ok(photo.original.startsWith('https://upload.wikimedia.org/'));
    assert.ok(photo.licenseUrl.startsWith('https://creativecommons.org/licenses/'));
    assert.ok(photo.author.length && photo.changes.includes('WebP'));
    assert.equal(photo.adaptationLicense, photo.license);
    assert.equal(credit.author, photo.author);
    assert.equal(credit.license, photo.license);
    assert.equal(credit.source, photo.source);
    assert.equal(credit.changes, photo.changes);
    const credits = fs.readFileSync(path.join(publicDir, 'img/events/photography/final-credits.html'), 'utf8');
    assert.ok(credits.includes(`id="${photo.slug}"`));
  }
});

test('F2.1: variantes WebP locales, dimensiones y hashes íntegros; tamaños responsivos sin hotlinks', () => {
  let files = 0;
  for (const photo of manifest) {
    for (const variant of photo.variants) {
      files++;
      const bytes = fs.readFileSync(path.join(publicDir, 'img/events/photography', variant.file));
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      assert.equal(bytes.length, variant.bytes);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), variant.sha256);
      assert.ok(variant.width >= 400 && variant.width <= 1280 && variant.height > 0);
    }
    const image = EVENT_PHOTOGRAPHY[photo.slug]!;
    for (const src of [image.src, image.portrait, image.hero].filter((s): s is string => Boolean(s))) {
      assert.ok(src.startsWith('/img/events/photography/'));
      assert.ok(fs.existsSync(path.join(publicDir, src)));
    }
    assert.match(image.srcSet, /\d+w, .*\d+w$/);
    assert.match(image.portraitSrcSet, /\d+w, .*\d+w$/);
  }
  assert.equal(files, 81);
});

test('F2.1: ambientales no se atribuyen al artista; las veinte propuestas mantienen SVG de respaldo', () => {
  const decisions = JSON.parse(fs.readFileSync(path.join(evidence, '../photographic-final/selection-decisions.json'), 'utf8')) as { slug: string; choice: string; reason: string }[];
  assert.equal(decisions.length, 20);
  assert.equal(EVENTS.filter((event) => event.image.photography).length, 20);
  for (const event of EVENTS) {
    const photo = event.image.photography;
    if (photo?.kind === 'environment') assert.ok(photo.alt.includes('no representa al artista'));
    assert.ok(event.image.photo.endsWith('.svg') && event.image.poster.endsWith('.svg'));
    assert.ok(decisions.some((d) => d.slug === event.slug && d.choice === photo!.kind));
  }
});


test('F2.1 definitivo: las variantes previas permanecen intactas y las fuentes son distintas por evento', () => {
  const previous = JSON.parse(fs.readFileSync(path.join(evidence, '../photographic-final/before-manifest.json'), 'utf8')) as PhotoRecord[];
  for (const photo of previous) for (const variant of photo.variants) {
    const bytes = fs.readFileSync(path.join(publicDir, 'img/events/photography', variant.file));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), variant.sha256);
  }
  assert.equal(new Set(manifest.map((photo) => photo.original)).size, 20);
});

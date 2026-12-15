import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS } from '../../data/events';
import { localDiscoverFallback } from './client';

test('AFORO Discover fallback local calcula presupuesto en pareja sin inventar eventos', () => {
  const res = localDiscoverFallback(
    {
      version: 1,
      query: 'Quiero ir a un concierto con mi enamorada con presupuesto de S/ 150 entre los dos',
    },
    EVENTS,
  );
  assert.equal(res.mode, 'fallback');
  assert.equal(res.intent.planType, 'couple');
  assert.equal(res.intent.partySize, 2);
  assert.equal(res.intent.maxTotalBudgetPen, 150);
  assert.ok(res.recommendations.length > 0);
  const validSlugs = new Set(EVENTS.map((e) => e.slug));
  for (const rec of res.recommendations) {
    assert.ok(validSlugs.has(rec.slug), `Slug real esperado: ${rec.slug}`);
  }
});

test('AFORO Discover fallback soporta comparación de eventos', () => {
  const res = localDiscoverFallback(
    { version: 1, query: 'Compara Los Vaguens vs The 1975' },
    EVENTS,
  );
  assert.equal(res.intent.mode, 'compare');
  assert.ok(res.comparison && res.comparison.length >= 2);
});

# Tareas · Fase 028

## Auditoría y diseño (completado)
- [x] T01 · Analizar percentiles por endpoint y cuellos de botella en evidencias `k6` de fases 026 y 027. [Auditoría](audit.md)
- [x] T02 · Evaluar las 10 dimensiones de rendimiento sobre el código real (`backend/` y `frontend/`) con referencias exactas. [Auditoría](audit.md)
- [x] T03 · Priorizar matriz de optimizaciones (impacto, esfuerzo, riesgo), hipótesis verificables y plan por oleadas en Spec Kit 028. [Spec](spec.md) · [Plan](plan.md)

## Implementación P0 y P1 (completado y validado A/B)
- [x] T04 · [P0] Implementar compresión `br`/`gzip` asíncrona en `backend/src/http.ts` con pruebas unitarias de negociación `Accept-Encoding`. [Resultados](results.md)
- [x] T05 · [P0] Extender `CatalogCachePort` / `CachedProjection` para cachear `GET /api/v1/catalog/published` con coalescing e invalidación inter-réplica. [Resultados](results.md)
- [x] T06 · [P0] Añadir `ETag`, `304` y `Cache-Control` público en endpoints de lectura del catálogo manteniendo `no-store` en rutas privadas. [Resultados](results.md)
- [x] T07 · [P1] Afinar `Pool` PG (`idleTimeoutMillis`, `statement_timeout`), eliminar `SELECT *` en `PgReservations` e insertar sectores con `UNNEST`. [Resultados](results.md)
- [x] T08 · [P1] Implementar paginación/filtros opcionales en `/api/v1/catalog/published` y `AbortController` en `frontend/src/lib/commerce/core-client.ts`. [Resultados](results.md)
- [x] T09 · [P1] Separar `react-vendor` y `national-media` en `frontend/vite.config.ts` reduciendo `index.js` de `423,9 kB` a `208,9 kB` sin alterar las 200 portadas. [Resultados](results.md)

## Oleada P2 (pendiente de evaluación)
- [ ] T10 · [P2] Desacoplar correos/tareas no críticas mediante `outbox_events` y evaluar traslado selectivo de Container Apps a `chilecentral`.

## Continuidad · 12 de diciembre de 2026

- [x] Reejecutar las pruebas focalizadas de P0 y P1 dentro de la regresión local con PostgreSQL y Redis.
- [x] Obtener el dictamen de promoción independiente de los cuatro hallazgos (`APROBADO` — `SEC-028-01` a `SEC-028-04` verificados y cerrados por Antigravity Carbon). [Handoff](HANDOFF-CARBON-2026-12-12.md) · [Auditoría](SECURITY-AUDIT.md)

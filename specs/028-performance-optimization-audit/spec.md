# 028 · Optimización de rendimiento basada en evidencias (026 y 027)

## Contexto y objetivo

A partir de las mediciones reales con `k6` en las fases [026](../026-performance-and-concurrency/results.md) y [027](../027-sustained-capacity/results.md) (incluyendo el soak de 30 minutos a 5 000 VU en Azure A2 y la matriz hasta 5 s), esta fase define las optimizaciones priorizadas para reducir latencias de lectura, consumo de ancho de banda, presión del pool PostgreSQL y peso inicial en móvil, **preservando íntegramente el monolito modular (ADR-001), la arquitectura hexagonal (ADR-002) y todas las invariantes transaccionales (ADR-003)**.

## Requisitos

- **R1 · Compresión HTTP**: Comprimir respuestas JSON `> 1 kB` con Brotli/gzip en `backend/src/http.ts` respetando `Accept-Encoding` y `Vary: Accept-Encoding`.
- **R2 · Caché de catálogo publicado y navegador**: Incorporar caché Redis *cache-aside* con *coalescing* e invalidación controlada para `GET /api/v1/catalog/published`, junto con `ETag` y `Cache-Control` público en endpoints de lectura del catálogo.
- **R3 · Paginación real y cancelación**: Soportar paginación y filtrado en backend (`limit`, `cursor`/`page`, `city`, `genre`, `q`) en `/api/v1/catalog/published` con `AbortController` en el cliente, manteniendo compatibilidad hacia atrás.
- **R4 · Higiene SQL y Pool PostgreSQL**: Reemplazar `SELECT *` por columnas explícitas, insertar sectores en lote (`UNNEST`), configurar `idleTimeoutMillis` y `statement_timeout`, y automatizar `EXPLAIN ANALYZE` en pruebas de laboratorio.
- **R5 · Optimización móvil y bundles**: Extraer datos DEMO y estilos no críticos del bundle inicial de `frontend/` sin romper los tests de regresión ni `Accessibility 100`.
- **R6 · Desacoplamiento de tareas no críticas**: Desplazar envíos de correo y tareas auxiliares fuera del camino crítico HTTP mediante `outbox_events` / cola controlada, conservando entrega *at-least-once*.

## Criterios de aceptación

- **CA-01**: Reducción medida `≥ 70 %` en bytes transferidos de `/catalog/events` y `/catalog/published` con compresión activa.
- **CA-02**: `catalog-published p95 < 120 ms` bajo carga equivalente a `azure-soak-p20` (`215 RPS`) y `0` violaciones en las 11 invariantes SQL.
- **CA-03**: Compatibilidad completa con contratos OpenAPI, `npm run check` (`frontend`), `backend` (`jest`), `studio` y `access` en verde.
- **CA-04**: Mejora medible en bundle inicial (`index-*.js < 95 kB` gzip) y Lighthouse Desktop/Mobile sin regresiones de accesibilidad ni `CLS`.
- **CA-05**: Cero cambios en ADR-001/002/003 ni exposición de servicios internos; toda optimización validada con medición A/B antes y después.

# Plan de implementación · Fase 028

Este plan organiza las optimizaciones en **3 oleadas incrementales** con compuerta de medición A/B después de cada oleada. **Esta fase actual es solo auditoría y planificación; la implementación requiere autorización explícita.**

## Oleada 1 — Quick Wins de mayor impacto y menor riesgo (P0)

1. **Compresión HTTP (`backend/src/http.ts`)**: negociar `br` / `gzip` con `node:zlib` para respuestas JSON `> 1 024 B`, añadiendo `Vary: Origin, Accept-Encoding`.
2. **Caché Redis para `/api/v1/catalog/published` (`backend/src/core.ts`, `cache-aside.ts`)**: reutilizar el puerto `CatalogCachePort` (arquitectura hexagonal intacta) con TTL corto (p. ej. `15–30 s`) e invalidación explícita al publicar en Studio o confirmar cambios de stock relevantes.
3. **Caché HTTP de navegador (`ETag` + `Cache-Control`)**: emitir `ETag` débil (`W/"..."`) y `Cache-Control: public, max-age=30, stale-while-revalidate=60` únicamente en `GET /api/v1/catalog/events` y `GET /api/v1/catalog/published`, manteniendo `no-store` en rutas autenticadas, reservas, pagos y Wallet.

**Verificación Oleada 1**: `npm --prefix backend test` + corrida corta `k6` en laboratorio local comparando `data_received`, `catalog-published p95` y `catalog-cache p95` antes/después.

## Oleada 2 — Escalabilidad de datos y móvil (P1)

4. **Higiene de Pool PG y SQL**: añadir `idleTimeoutMillis: 30_000` y `statement_timeout` en `backend/src/server.ts`, reemplazar `SELECT *` en `PgReservations`, cambiar `initializeCapacity` a inserción masiva con `UNNEST`, y documentar `EXPLAIN ANALYZE` de `published()` y `quoteStock()`.
5. **Paginación real de `/api/v1/catalog/published`**: aceptar parámetros opcionales `?limit=&cursor=&city=&genre=&q=` (sin romper clientes que llamen sin parámetros) y añadir `AbortController` en `frontend/src/lib/commerce/core-client.ts`.
6. **Reducción del bundle inicial en `frontend/`**: cargar `EVENTS` y `national-media.json` de forma diferida cuando `usesPublishedCatalog === true` y dividir estilos secundarios.

**Verificación Oleada 2**: `npm --prefix frontend run check`, `npm --prefix backend test`, Lighthouse (Desktop + Mobile throttled 4G) y `k6` en escalones `10 s`, `7 s` y `5 s` verificando las 11 invariantes SQL.

## Oleada 3 — Desacoplamiento asíncrono y región (P2)

7. **Tareas no críticas vía `outbox_events`**: desacoplar envío de correos (`ResendMail`) y auditoría no bloqueante del hilo de respuesta HTTP; evaluar si la emisión de boletos permanece síncrona (para entrega inmediata en Wallet) o pasa a confirmación rápida.
8. **Evaluación operativa de región `chilecentral`**: ejecutar prueba piloto controlada de latencia desde Perú a `aforo-api-core` en `chilecentral` manteniendo Neon y Upstash (solo con autorización de despliegue).

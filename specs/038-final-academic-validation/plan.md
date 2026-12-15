# Plan de Ejecución · Spec Kit 038 — Validación Definitiva y Cierre Académico

## 1. Entorno Experimental Aislado (Concurrencia)
- **PostgreSQL 16**: contenedor local Docker `aforo-closure-local-postgres-1` (`127.0.0.1:55432`, base `aforo_test`).
- **Redis 7**: contenedor local Docker `aforo-closure-local-redis-1` (`127.0.0.1:56379`).
- **API Core**: instancia local compilada (`backend/dist/server.js`) apuntando exclusivamente a `aforo_test` + Redis local, nunca a producción ni a Gemini externo.
- **Barreras de sincronización**: `Promise.all` con preparación previa de identidades/sesiones y disparo simultáneo en una única microtarea de red para provocar contención real sobre la misma fila `sector_inventory` / `payments` / `access_admissions`.

## 2. Fases de Verificación
1. **Verificación de estado final**:
   - Sondas de salud en `https://aforo.tech`, `https://studio.aforo.tech`, `https://access.aforo.tech` y `API Core v1.1.0`.
   - Suites completas locales: `backend` (unit + integration), `frontend` (`npm run check`), `studio` (`build + test`), `access` (`build + test`).
2. **Suite experimental `run-concurrency-038.cjs`**:
   - Ejecuta `CP-01` a `CP-08` en orden limpio sobre eventos de prueba aislados, mide solicitudes, éxitos, rechazos comerciales (`409`), errores técnicos (`5xx`), throughput (`req/s`), `p50`, `p95`, `p99` y duración total.
   - Ejecuta auditoría SQL post-experimento en PostgreSQL verificando 7 invariantes de integridad (sobreventa, inventario negativo, consistencia reservas/pagos/boletos, emisiones duplicadas, idempotencia, admisión única y recuperación de expiradas).
3. **Evidencias visuales Playwright**:
   - `capture-cp01-visual.cjs`: dos contextos de navegador independientes (Comprador A y Comprador B) sobre la instancia local de Web + API Core + PostgreSQL con 1 sola entrada disponible, capturando estado inicial, disparo concurrente, ganador/perdedor, inventario final, boleto emitido (QR enmascarado) y verificación SQL + grabación WebM.
   - `verify-ayacucho-regional.cjs`: verificación en vivo y local de Escena Local + Discover filtrando Ayacucho (catálogo, recintos, ubicación, navegación y distinción DEMO vs real).
4. **Cierre documental**:
   - `matriz-trazabilidad.md`, `resultados.md` y `cierre-academico.md` sin cifras inventadas y con enlaces clicables verificables.

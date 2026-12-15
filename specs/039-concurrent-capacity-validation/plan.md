# Plan Técnico · Spec Kit 039 — 5.000 Peticiones Simultáneas

## 1. Fase de Diagnóstico (`diagnose-cp04.cjs`)
- Reproducir `CP-04` (`1.000` solicitudes simultáneas) capturando:
  - Código real de cada error del cliente (`err.cause?.code`, `err.code`, `err.message`), estado HTTP y latencias.
  - Métricas del servidor: `pool.totalCount`, `pool.idleCount`, `pool.waitingCount`, `monitorEventLoopDelay()`, uso de CPU/memoria, tiempos de espera en `pg_locks`, y duración interna de `PgReservations.hold`.
- Determinar con evidencia si los `684 NETWORK_ERROR` provienen de:
  1. Generador de carga (`undici` / `fetch()` sin pool/timeouts adecuados o límite de sockets en un solo proceso).
  2. Servidor HTTP (`http.Server` backlog/timeouts/conexiones).
  3. Pool PostgreSQL (`max=20`, `connectionTimeoutMillis: 5000`) o contención de `SELECT ... FOR UPDATE` + múltiples round-trips por transacción.

## 2. Optimización Basada en Evidencia
- Aplicar únicamente optimizaciones demostradas (p. ej. reducir round-trips SQL dentro de la transacción `hold` en PostgreSQL manteniendo `SELECT ... FOR UPDATE` y `pg_advisory_xact_lock`, ajustar `connectionTimeoutMillis` / backpressure limpio / pool, evaluar escalamiento horizontal de réplicas de API Core detrás de un balanceador local, y usar un generador de carga multi-worker `worker_threads` con `node:http` para eliminar el cuello de botella del cliente).

## 3. Validación Progresiva, Escenarios A–E (3×) y Reporte HTML
- Ejecutar `run-progressive-039.cjs` (`100`, `500`, `1.000`, `2.500`, `5.000`) y `run-scenarios-039.cjs` (Escenarios **A, B, C, D, E**, repitiendo **A, B y C** 3 veces sobre estados iniciales equivalentes con auditoría SQL en cada corrida).
- Verificar regresión completa (`backend`, `frontend`, `studio`) tras cualquier optimización de código.
- Generar `specs/039-concurrent-capacity-validation/reporte-5000.html` y `resultados.md`.

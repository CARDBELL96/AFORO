# AFORO · Cierre técnico del Sprint 2

25 de noviembre de 2026 · rama dev

Redis acelera el listado público mediante Cache-Aside. PostgreSQL conserva todas las decisiones de reserva, precio, cupo, pago y admisión. El ajuste en Reservations evita repetir una lectura bloqueada. Se auditó la frontera entre puertos y adaptadores y se segregaron los contratos de consulta de Catalog.

- [Análisis de base de datos](database.md) y [estrategia de caché con diagrama Mermaid](cache.md).
- [Matrices SOLID y patrones](solid.md).
- [Comparativa de rendimiento y gráficos](performance.md).
- [Guía de ejecución y defensa](demo.md).

## Matriz de cumplimiento

| Requisito | Estado verificable | Pendiente |
|---|---|---|
| 01 · Estilo | Monolito modular con seis módulos en un único proceso. | Ampliación del alcance funcional de los módulos. |
| 02 · Enfoque | Casos de uso, puertos y adaptadores. Redis es un adaptador sustituible. | Ocultar la forma técnica de Sql tras un contexto de unidad transaccional si evoluciona la composición. |
| 03 · SDD | Característica 006 con criterios C05/C06, plan, aceptación y registro de tareas. | Ninguno en el corte. |
| 04 · REST/OpenAPI | Swagger y CSS respondieron 200. OpenAPI 3.0.3 documenta ocho rutas funcionales, incluida métricas de caché. | Pasarela, webhooks y reconciliación offline. |
| 05 · BD y caché | PostgreSQL 16 verificado. Redis 7 con TTL, invalidación poscommit, fallback y recuperación. Cero sobreventas en las dos corridas de contención. | Meta de latencia bajo ráfaga y dimensionamiento en un entorno representativo. |
| 06 · SOLID y patrones | Matrices verificables en código y pruebas. Repository, Adapter, DI, Decorator, Cache-Aside, Facade y Outbox. Interfaz de firma con una implementación Ed25519. | Múltiples estrategias concretas cuando exista un caso real. |
| 07 · Jest, cobertura y CI | 11/11 Jest. 89,37 % de líneas y 77,20 % de ramas. 68/68 Web. Pipeline conserva las verificaciones y añade Redis. | Ejecución remota de GitHub Actions, que no se lanzó en este cierre. |
| 08 · Atributos | Seis escalones hasta 2.000 VU, más comparación de catálogo y caída real de Redis. | p95 de 250 ms no alcanzado. Siguen pendientes pasarela externa, validación móvil offline y pruebas sostenidas. |

## Evidencia y límites

- [Jest](evidence/jest.txt) y [cobertura HTML](evidence/coverage-html/index.html). La cobertura es sobre el código compilado y su denominador incluye la implementación de caché añadida. [Comprobación Web](evidence/web-check.txt).
- [Swagger y OpenAPI](evidence/swagger.json). [Prueba REST con Redis detenido](evidence/rest-redis-down.json) confirma 20 propuestas, pago simulado, dos boletos, admisión inicial y rechazo del segundo ingreso. [Contadores de caída y recuperación](evidence/failover.json) muestran fallback y aciertos tras el reinicio. Jest también comprueba TTL real de caché e invalidación atómica.
- [PostgreSQL después de carga](evidence/postgres-postload.txt). Los contadores SQL acumulados incluyen actividad ajena a la ventana de k6 dentro del mismo laboratorio. La medición de origen por corrida usa los contadores HTTP de catálogo.
- [Datos de las cuatro corridas equivalentes](evidence/catalog/comparison.json) y [seis escalones](evidence/contention/runs.json). A 2.000 VU, p95: 2.086,1 ms frente a 2.069,5 ms históricos. Los resultados no demuestran una mejora a ese nivel. A 500 VU desaparecieron los errores en esta corrida, con p95 superior. En catálogo, los dos escenarios con Redis caliente sirvieron 1.602 respuestas sin lecturas SQL y no mostraron mejora consistente de p95.
- El laboratorio Windows utilizó el [port comunitario de Redis 7.4.11](https://github.com/redis-windows/redis-windows/releases/tag/7.4.11) verificado contra el SHA-256 publicado por el proyecto. La prueba usó localhost. El entorno reproducible de Compose y CI usa la imagen Redis 7.4. El rendimiento medido no se extrapola a ese entorno.

## Balance de archivos

Modificados: `backend/src/core.ts`, `server.ts`, `http.ts`, `openapi.ts`, `modules/catalog/application/facade.ts`, `modules/catalog/infrastructure/postgres.ts`, `modules/reservations/application/facade.ts` (rutas relativas a backend/src salvo el prefijo indicado en core.ts), `backend/scripts/setup.ts`, `backend/scripts/smoke.cjs`, `backend/load/contention.js`, `backend/load/run.cjs`, `backend/package.json`, `backend/package-lock.json`, `backend/compose.yaml`, `.github/workflows/sprint2.yml` y los documentos de seguimiento 006.

Añadidos: `backend/src/modules/catalog/application/cache-aside.ts`, `backend/src/modules/catalog/infrastructure/redis.ts`, `backend/tests/cache.test.cjs`, scripts de invalidación, auditoría SQL y caída de Redis, comparador de catálogo y esta carpeta de cierre con resultados, gráficos y reproducción.

Conservados: esquema SQL y ADR, frontend, catálogo y fotografías, Wallet, checkout, Studio y cliente Access, código transaccional de pago y admisión, pruebas previas y evidencias originales. Sin sustituciones históricas. El flujo integrado sigue limitado a un sector por pedido y pago simulado. Sin commits, merges ni push.

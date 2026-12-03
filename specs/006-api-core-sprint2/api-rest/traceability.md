# Trazabilidad REST del Sprint 2

26 de noviembre de 2026 · dev · [Especificación SDD](../spec.md)

Los identificadores coinciden con `operationId`. Las referencias de prueba apuntan a escenarios ejecutables. Las rutas de soporte de Swagger también están inventariadas.

| Método y ruta | Módulo o responsabilidad | Operación y código | SDD | Prueba automatizada |
|---|---|---|---|---|
| `GET /api/v1/catalog/events` | Catalog | `listEvents` → `CachedCatalog.events` → `CatalogReader` → `PgCatalog` | S2-01, S2-API-01 | [REST y Swagger][core], [Cache-Aside][cache] |
| `POST /api/v1/identity/demo-session` | Identity | `createDemoSession` → `IIdentityModuleFacade.session` → `DemoIdentity` | S2-05, S2-06, S2-API-01 | [Sesión FAN y clave de operador][core], [contrato][contract] |
| `POST /api/v1/reservations/hold` | Reservations | `holdReservation` → `Reservations.hold` → `ReservationPort` | S2-01 a S2-03, S2-API-01 | [TTL, aforo, cuota y REST][core] |
| `POST /api/v1/reservations` | Reservations | `holdReservationAlias` → mismo caso de uso, contrato y clave | S2-01 a S2-03, S2-07, S2-API-02 | [Repetición entre rutas y conflicto][core], [equivalencia del contrato][contract] |
| `POST /api/v1/payments/demo` | Payments → Tickets | `approveDemoPayment` → `Core.approve` → `Payments.approve`, outbox y `Tickets.issue` | S2-04, S2-API-01 | [Expiración, idempotencia, emisión y REST][core], [smoke][smoke] |
| `POST /api/v1/access/validate-entry` | Access → Tickets | `validateEntry` → `Access.scan` → `ITicketsModuleFacade.verify` y `AdmissionPort.admit` | S2-05, S2-API-01 | [Firma, permiso, reintento, exclusión e ingreso REST][core], [smoke][smoke] |
| `GET /health` | System | `getHealth` → política de disponibilidad → sonda PostgreSQL en `server.ts` | S2-API-01, [007 C01][cloud] | [Health 200/503][deploy], [verificador de arranque][runtime] |
| `GET /metrics/cache` | Observability | `getCacheMetrics` → `CachedCatalog.metrics` | [Cierre C05][closure], S2-API-01 | [Métricas][cache], [acierto y fallback][runtime] |
| `GET /openapi.json` | System | `getOpenApi` → documento OpenAPI | S2-06, S2-API-01 | [Igualdad del contrato servido][core], [rutas, roles y referencias][contract] |
| `GET /docs` | System | `showSwagger` → interfaz HTML | S2-06, S2-API-01 | [HTML y recursos][core], [Swagger en navegador][browser] |
| `GET /docs/swagger-ui.css` y `GET /docs/swagger-ui-bundle.js` | System | Recursos estáticos de Swagger UI, cargados por `/docs` | S2-06, S2-API-02 | [Carga de ambos archivos][core] |
| `OPTIONS` con origen permitido | Adaptador HTTP | Preflight CORS transversal. Responde 204 y habilita GET, POST, Authorization, Content-Type e Idempotency-Key | S2-API-02, [007 C02][cloud] | [Preflight y política de origen][deploy], [verificador][runtime] |

## Correspondencia con AFORO Web

| Uso en checkout | Contrato |
|---|---|
| Abrir sesión | `POST /identity/demo-session`, rol FAN, consume `token`. |
| Resolver sector seleccionado | `GET /catalog/events`, consume los identificadores de evento y sectores. |
| Iniciar o recuperar reserva | `POST /reservations/hold`, envía JWT e Idempotency-Key. Consume `id`, `unitCents`, `expiresAt` y `status`. |
| Confirmar pago simulado y abrir Wallet | `POST /payments/demo`, envía JWT e Idempotency-Key. Consume datos del pedido y los identificadores y tokens de los boletos. |

Web antepone `/api/v1`, usa el proxy dev o el origen configurado en 007, y muestra `error.code` y `error.message` a través de `CoreError`. El cliente operador del smoke usa Access directamente. [Cliente Web][client] · [Checkout][checkout].

[core]: ../../../backend/tests/core.test.cjs
[contract]: ../../../backend/tests/openapi.test.cjs
[cache]: ../../../backend/tests/cache.test.cjs
[deploy]: ../../../backend/tests/deploy.test.cjs
[smoke]: ../../../backend/scripts/smoke.cjs
[runtime]: ../../../backend/scripts/verify-deploy.cjs
[browser]: browser.cjs
[cloud]: ../../007-railway-cloud/spec.md
[closure]: ../closure/acceptance.md
[client]: ../../../frontend/src/lib/commerce/core-client.ts
[checkout]: ../../../frontend/src/pages/CoreCheckout.tsx

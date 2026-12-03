# Auditoría REST y Swagger del Sprint 2

26 de noviembre de 2026 · Rama dev · [Especificación](../spec.md) · [Matriz de trazabilidad](traceability.md)

## Resultado

Se publican diez operaciones en OpenAPI 3.0.3. Seis son rutas de negocio, incluida la ruta compatible de reservas usada en EAC-02. Dos son operativas y dos sirven la documentación. Swagger carga además dos archivos estáticos. Las solicitudes OPTIONS se resuelven como preflight transversal con la política de CORS.

OpenAPI declara Catalog, Identity, Reservations, Payments, Tickets, Access, System y Observability. Tickets queda descrito como módulo interno en el contrato. Payments devuelve los boletos que emite Tickets y Access delega a Tickets la comprobación de firma. Cada operación publicada tiene un identificador único, resumen, descripción, tipos, ejemplos y respuestas aplicables. Los cuerpos y errores reutilizan esquemas, y las operaciones protegidas indican JWT y rol. Las reservas y el pago declaran `Idempotency-Key`. Access usa `attemptId` como parte de su cuerpo. [OpenAPI 3.0.3](https://spec.openapis.org/oas/v3.0.3).

## Revisión arquitectónica y compatibilidad

- `backend/src/http-contract.ts` concentra método, ruta y restricciones sintácticas compartidas. El adaptador primario sigue centralizando JSON, CORS, autenticación y traducción de errores. Su dependencia se limita a las fachadas que llama.
- `backend/src/openapi.ts` construye Paths a partir del inventario compartido. Los límites de reserva provienen del dominio. `backend/src/http.ts` acepta `application/json` con parámetros válidos como `charset` y devuelve 415 para nombres que solo comparten el prefijo.
- Se mantienen los puertos de aplicación y los adaptadores PostgreSQL, Redis, JWT y firma. La coordinación entre Reservations, Payments y Tickets sigue en la composición del monolito y en sus fachadas. No se cambiaron el esquema, los bloqueos de inventario, el outbox, el TTL ni el control atómico de ingreso.
- Web conserva los cuatro contratos utilizados por checkout, el formato del error y los prefijos públicos. El alias `/api/v1/reservations` conserva la misma clave y respuesta que `/api/v1/reservations/hold`.

Se añadió `backend/tests/openapi.test.cjs` y se amplió `backend/tests/core.test.cjs`. En Spec Kit se complementaron `spec.md`, `plan.md` y `tasks.md` de la característica 006. El escenario de Chrome, la matriz y las evidencias nuevas quedaron en `api-rest/`.

## Validación local

| Comprobación | Resultado |
|---|---|
| Jest sobre PostgreSQL 16.15 y Redis 7.4.11 | 16 de 16 en 4 suites. 88,34 % de líneas y 76,67 % de ramas. Se ejecutaron las pruebas existentes de contención, expiración, cuota, idempotencia y firma. [Salida Jest](evidence/jest.txt) · [LCOV](evidence/coverage.lcov) |
| OpenAPI servido | Coincidencia con el contrato compilado, referencias resueltas, roles, alias y respuestas verificadas. Se comprobó Swagger HTML, CSS y JavaScript. [Documento publicado](evidence/openapi.json) |
| Flujo HTTP en perfil de producción local | 20 eventos, reserva de dos unidades, pago simulado, dos boletos, repetición idempotente y segundo ingreso rechazado. Se observaron un hit de caché y recuperación desde PostgreSQL con Redis inaccesible. [Ejecución](evidence/flow.json) |
| Web | 68 de 68. TypeScript y compilación de Vite completados. [Salida](evidence/web.txt) |
| Chrome | Swagger renderizó los ocho grupos y diez operaciones. El checkout confirmó la reserva en la base aislada y mostró el boleto en Wallet. El token coincidió con el de la API. [Captura Swagger](evidence/swagger.png) · [Resultado](evidence/browser.json) |

## Alcance pendiente

El corte académico mantiene pago simulado y acceso en línea. Quedan pendientes la administración de eventos y los reportes de Studio, registro o renovación de sesiones, pasarela real y webhooks, rutas propias de consulta o reemisión de boletos, y precarga de padrón o conciliación offline para Access. La auditoría se ejecutó en laboratorio local. [Diseño C4 de módulos](../../../docs/04-modelo-c4/Nivel3-Diagrama-de-Componentes.md).

## Reproducir

Usa las variables del [laboratorio](../quickstart.md). En `backend`, ejecuta `npm run check` con PostgreSQL de pruebas. Luego ejecuta `npm run build:deploy` y `node scripts/verify-deploy.cjs` con una base local terminada en `_test` y Redis local configurado. En `frontend`, ejecuta `npm run check`. Las evidencias históricas del Sprint 2 y de su cierre se conservan en sus rutas originales.

Para repetir el ensayo de Chrome, inicia la API en el puerto 4310 y Web en el 4182 con `VITE_AFORO_CORE=1`. Desde la raíz ejecuta `node specs/006-api-core-sprint2/api-rest/browser.cjs` con Playwright disponible. Puedes indicar su ruta con `AFORO_PLAYWRIGHT_MODULE` y la del navegador instalado con `AFORO_BROWSER_EXECUTABLE`. El ensayo crea una compra en la base de pruebas.

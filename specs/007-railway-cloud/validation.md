# Evidencia de preparación cloud

26 de noviembre de 2026 · dev · Fase Spec Kit 007

## Auditoría

Se identificaron tres dependencias del laboratorio de Sprint 2. La API escuchaba en loopback, Web dependía del proxy Vite y la preparación de datos usaba TypeScript y las dependencias de desarrollo. El despliegue requiere una dirección de escucha accesible en el contenedor, un origen HTTPS público para Web y una preparación de PostgreSQL que pueda ejecutarse con el artefacto de producción.

La configuración distingue el modo local del perfil de producción. PostgreSQL sigue siendo la autoridad para inventario, expiración y validación de acceso. Redis conserva su función auxiliar. El contrato del catálogo, las reglas de negocio y las decisiones arquitectónicas del Sprint 2 se conservaron.

## Resultados del laboratorio

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Jest y compilación de backend | 14 de 14 en 3 suites. 86,78 % de líneas y 74,84 % de ramas. | [Jest](evidence/jest.txt), [LCOV](evidence/coverage.lcov) |
| Web, TypeScript y producción | 68 de 68 en `npm run check`. La compilación separada incluyó el origen HTTPS de prueba y el fallback SPA. | [Web](evidence/web.txt), [build independiente](evidence/web-public-build.txt) |
| Arranque con dependencias de producción | Node y el artefacto compilado arrancaron con `NODE_ENV=production`, `npm ci --omit=dev` y un `PORT` explícito. | [Ejecución](evidence/runtime.json), [verificador](../../backend/scripts/verify-deploy.cjs) |
| PostgreSQL 16.15 | La migración 001 se registró y se reconoció al repetirla. El seed se repitió con 20 propuestas. Jest verificó concurrencia de migración y conservación de precio y ventas. | [Ejecución](evidence/runtime.json), [Jest](evidence/jest.txt) |
| Redis 7.4.11 | Una consulta de origen y un hit en dos consultas. La carga DEMO invalidó la caché. Con Redis inaccesible se sirvieron 20 propuestas desde PostgreSQL. | [Ejecución](evidence/runtime.json), [verificador](../../backend/scripts/verify-deploy.cjs) |
| Salud, CORS y Swagger | Se verificaron health, preflight y OpenAPI/Swagger en el perfil de producción local. Jest verificó el 503 ante fallo de PostgreSQL y HSTS con protocolo HTTPS indicado por el proxy. | [Jest](evidence/jest.txt), [verificador](../../backend/scripts/verify-deploy.cjs) |
| Compra y acceso por API | Catálogo, reserva de dos unidades, pago simulado idempotente, dos boletos firmados, primer ingreso aceptado y repetición rechazada. | [Ejecución](evidence/runtime.json) |

Para reproducir el ensayo, ejecuta `npm ci` en backend y frontend. En backend, con `DATABASE_URL` de una base de pruebas terminada en `_test` y `REDIS_URL` local, ejecuta `npm run check`, `npm run build:deploy` y `node scripts/verify-deploy.cjs`. El verificador usa un esquema y un espacio de nombres de caché propios. En frontend ejecuta `npm run check`. Consulta la [guía Railway](railway.md) para repetir la compilación estática con origen HTTPS.

## Inventario de esta fase

| Estado | Archivos |
|---|---|
| Creados | `Dockerfile`, `.dockerignore`, `backend/src/config.ts`, `backend/src/db/deploy.ts`, `backend/scripts/export-demo.ts`, `backend/scripts/verify-deploy.cjs`, `backend/tests/deploy.test.cjs`, `frontend/public/_redirects` y los documentos y evidencias de `specs/007-railway-cloud/`. |
| Modificados | `backend/package.json`, `backend/src/server.ts`, `backend/src/http.ts`, `backend/src/openapi.ts`, `backend/scripts/smoke.cjs` y `frontend/src/lib/commerce/core-client.ts`. |
| Conservados | Esquema transaccional `backend/schema.sql`, ADR, evidencias de Sprint 2, catálogo, Wallet, checkout, Studio y Access. |

## Pendientes de publicación

La validación usó Node directamente porque el equipo local carece de Docker y Podman. Queda probar la construcción de la imagen, el despliegue, el TLS del dominio y el flujo completo desde el frontend publicado en un entorno autorizado. El código validado incluye trabajo que aún está en la copia local de `dev`. Railway tendrá acceso después de que se revise y publique el conjunto correspondiente. Las pruebas masivas quedan fuera de esta fase.

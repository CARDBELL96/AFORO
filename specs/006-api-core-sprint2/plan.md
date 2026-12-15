# Plan técnico

API Core en un proceso Node.js con seis módulos. Los casos de uso dependen de puertos y las consultas PostgreSQL viven en sus adaptadores. La composición comparte la transacción mediante fachadas en memoria. Reservations es titular de inventario y reservas. Payments escribe la confirmación y el outbox en esa misma transacción. Tickets procesa el evento persistido con clave por pedido y ordinal. Access custodia el ingreso único. Identity emite credenciales de demostración por rol.

PostgreSQL 16 es la autoridad. La expiración se reconcilia al operar y con un proceso periódico. Redis queda como mejora auxiliar y no participa en el camino crítico. Se valida primero el invariante en PostgreSQL y después el flujo HTTP y Web. Las cargas se ejecutan contra una base de demostración aislada.

## Cierre de 05 y 06

Cache-Aside sobre el listado público con Redis 7 opcional, TTL e invalidación poscommit. Separar CatalogReader de SectorLookup y quitar una lectura de inventario repetida bajo el mismo bloqueo. Comparar catálogo A/B, repetir ráfaga local y verificar caída y recuperación reales. [Diseño y diagrama](closure/cache.md) · [Análisis de código](closure/solid.md).

## Revisión del contrato REST

Compartir el inventario de rutas y las restricciones sintácticas entre el adaptador HTTP y OpenAPI. Mantener una entrada HTTP común que delega a las fachadas de los módulos y a la composición existente para emitir boletos. Validar el contrato con respuestas HTTP, conservar el esquema transaccional y registrar las nuevas evidencias junto al cierre histórico.

## Preparación de Checkout Pro Sandbox

Primero validar el contrato de liquidación con respuestas de prueba. Después implementar registro de intentos y consulta de órdenes por un puerto secundario. Conectar el webhook a conciliación en Payments y completar comprobación de escenarios vencidos, repetidos y rechazados antes de activar el adaptador. Conservar el modo simulado y las fachadas de Reservations y Tickets.

## Implementación de Checkout Pro Orders Sandbox

- El caso de uso de Payments orquesta la creación y la conciliación mediante puertos. Los adaptadores secundarios consumen Orders y persisten el intento en PostgreSQL mediante la migración aditiva 013.
- Las rutas bajo `/api/v1/payments/mercado-pago` exponen disponibilidad, inicio, estado y webhook. Inicio y estado se limitan al comprador autenticado. El webhook verifica `x-signature`, `x-request-id` y `data.id`, y luego consulta la orden directamente en Mercado Pago.
- El mismo intento aporta la referencia externa y la clave de idempotencia. La acreditación utiliza la operación transaccional de Payments y su Outbox existente. La ventana de Checkout es de cinco minutos y requiere al menos 330 segundos de reserva al iniciar.
- En el portal de Mercado Pago, registrar la URL HTTPS de webhook en modo Prueba y seleccionar **Order (Mercado Pago)**. API Core requiere `MERCADO_PAGO_TEST_ACCESS_TOKEN`, `MERCADO_PAGO_TEST_SELLER_ID`, `MERCADO_PAGO_WEBHOOK_SECRET` y `AFORO_WEB_ORIGIN` cuando se activa la modalidad. Las credenciales se entregan mediante el almacén protegido.
- Para validar externamente, verificar el vendedor, crear una orden, completar el checkout con los medios oficiales de prueba y confirmar entrega de webhook firmado, acreditación, Wallet, admisión y rechazo del ingreso duplicado. Publicar únicamente tras superar la validación.

## Plan de verificación de cobertura

1. Medir primero la suite existente con PostgreSQL 16 y Redis 7.4 locales y registrar los conteos. Usar Docker Compose y la cadena de migraciones real sobre una base de pruebas.
2. Extender el recorrido HTTP existente con gestión administrativa de cuentas, mutaciones del ciclo de vida y pagos de monto incorrecto. Añadir casos negativos de configuración, firma y vendedor Sandbox, y comprobar el canje usando una nueva instancia de API Core y PostgreSQL persistente.
3. Generar HTML, JSON y LCOV de API Core con referencias a TypeScript. Medir Web, Studio y Access con los reporteros TAP y LCOV del runner de Node.
4. Reutilizar el workflow del Sprint 2 para exigir los servicios de integración y archivar los reportes. Mantener la evidencia de navegador fuera de Git y del artefacto de cobertura.

## Exposición de pruebas

1. Conservar Node Test y Jest. Extraer resultados de sus reporteros y presentar un HTML navegable común para unitarias e integración. Vitest UI requiere migrar al runner Vitest y Allure sería un segundo pipeline de reportes.
2. Reutilizar los recorridos de Studio y continuidad de compra con un adaptador Playwright Chromium. Generar HTML, JSON, capturas enmascaradas y, en local, videos y trazas. Probar tarjeta y Yape sin acceso a proveedores reales.
3. Ejecutar migraciones en la base local y volver a medir la suite integrada. Reutilizar el workflow del Sprint 2. Subir cobertura e índice y, cuando la suite E2E pase, el reporte con capturas enmascaradas. Desactivar grabaciones y trazas en CI.

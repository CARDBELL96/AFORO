# Plan técnico

API Core en un proceso Node.js con seis módulos. Los casos de uso dependen de puertos y las consultas PostgreSQL viven en sus adaptadores. La composición comparte la transacción mediante fachadas en memoria. Reservations es titular de inventario y reservas. Payments escribe la confirmación y el outbox en esa misma transacción. Tickets procesa el evento persistido con clave por pedido y ordinal. Access custodia el ingreso único. Identity emite credenciales de demostración por rol.

PostgreSQL 16 es la autoridad. La expiración se reconcilia al operar y con un proceso periódico. Redis queda como mejora auxiliar y no participa en el camino crítico. Se valida primero el invariante en PostgreSQL y después el flujo HTTP y Web. Las cargas se ejecutan contra una base de demostración aislada.

## Cierre de 05 y 06

Cache-Aside sobre el listado público con Redis 7 opcional, TTL e invalidación poscommit. Separar CatalogReader de SectorLookup y quitar una lectura de inventario repetida bajo el mismo bloqueo. Comparar catálogo A/B, repetir ráfaga local y verificar caída y recuperación reales. [Diseño y diagrama](closure/cache.md) · [Análisis de código](closure/solid.md).

## Revisión del contrato REST

Compartir el inventario de rutas y las restricciones sintácticas entre el adaptador HTTP y OpenAPI. Mantener una entrada HTTP común que delega a las fachadas de los módulos y a la composición existente para emitir boletos. Validar el contrato con respuestas HTTP, conservar el esquema transaccional y registrar las nuevas evidencias junto al cierre histórico.

## Preparación de Checkout Pro Sandbox

Primero validar el contrato de liquidación con respuestas de prueba. Después implementar registro de intentos y consulta de órdenes por un puerto secundario. Conectar el webhook a conciliación en Payments y completar comprobación de escenarios vencidos, repetidos y rechazados antes de activar el adaptador. Conservar el modo simulado y las fachadas de Reservations y Tickets.

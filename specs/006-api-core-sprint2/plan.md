# Plan técnico

API Core en un proceso Node.js con seis módulos. Los casos de uso dependen de puertos y las consultas PostgreSQL viven en sus adaptadores. La composición comparte la transacción mediante fachadas en memoria. Reservations es titular de inventario y reservas. Payments escribe la confirmación y el outbox en esa misma transacción. Tickets procesa el evento persistido con clave por pedido y ordinal. Access custodia el ingreso único. Identity emite credenciales de demostración por rol.

PostgreSQL 16 es la autoridad. La expiración se reconcilia al operar y con un proceso periódico. Redis queda como mejora auxiliar y no participa en el camino crítico. Se valida primero el invariante en PostgreSQL y después el flujo HTTP y Web. Las cargas se ejecutan contra una base de demostración aislada.

## Cierre de 05 y 06

Cache-Aside sobre el listado público con Redis 7 opcional, TTL e invalidación poscommit. Separar CatalogReader de SectorLookup y quitar una lectura de inventario repetida bajo el mismo bloqueo. Comparar catálogo A/B, repetir ráfaga local y verificar caída y recuperación reales. [Diseño y diagrama](closure/cache.md) · [Análisis de código](closure/solid.md).

# Requisito 06 · Auditoría de código

| Principio | Módulo, archivo y clase | Fragmento | Aplicación comprobable |
|---|---|---|---|
| S · Responsabilidad única | Reservations · `domain/rules.ts`, `assertAvailability`; `infrastructure/postgres.ts`, `PgReservations` | `if (owned + quantity > QUOTA)` y `SELECT … FOR UPDATE` | La regla calcula límites y el adaptador administra filas y concurrencia. Jest verifica la regla por separado y la carrera contra PostgreSQL. |
| O · Abierto/cerrado | Catalog · `application/cache-aside.ts`, `CachedCatalog` | `constructor(private source: CatalogReader, private cache?: CatalogCachePort)` | El listado agrega caché por composición. El repositorio existente y los casos de reserva siguen funcionando. Las pruebas inyectan un doble y Redis real. |
| L · Sustitución de Liskov | Catalog · `application/facade.ts` y `cache-aside.ts`; `infrastructure/postgres.ts` | `events(): Promise<PublicEvent[]>` | PgCatalog y CachedCatalog satisfacen el puerto de listado con el mismo modelo. Un acierto puede devolver una vista temporal según el contrato público. El sustituto no implementa la lectura transaccional de sector. Jest compara respuestas. |
| I · Segregación de interfaces | Catalog · `application/facade.ts`; Reservations · `application/facade.ts` | `CatalogReader` ofrece events; `SectorLookup` ofrece sector | Reservations recibe solo SectorLookup. El listado recibe solo CatalogReader. La prueba cambia el precio con un catálogo cacheado y confirma que el hold toma el vigente. |
| D · Inversión de dependencias | Reservations · `application/facade.ts`; Tickets · `application/facade.ts`; composición · `src/core.ts` | `private repository: (db: Sql) => ReservationPort`; `private signer: TicketSigner` | Casos de uso dependen de contratos. core.ts conecta PostgreSQL y Ed25519. TypeScript comprueba la conformidad y Jest usa puertos aislados. |

Dominio y casos de uso no importan pg, redis, Fastify, Express ni repositorios concretos. Los casos de uso de Reservations y Payments aún reciben un puerto transaccional Sql con forma técnica. Esto permite compartir la unidad de trabajo actual sin importar el driver, pero un contexto transaccional opaco sería un refinamiento posterior. Tickets tiene dependencias en primitivas Node para UUID y Buffer, mientras que el algoritmo de firma queda en un puerto. No se introdujeron capas de relleno.

| Patrón | Implementación real | Evidencia |
|---|---|---|
| Repository | PgReservations, PgTickets, PgCatalog y sus contratos | Pruebas de PostgreSQL y restricciones. |
| Adapter | PgReservations, RedisCatalogCache, EventSigner y httpServer | Persistencia, caché, firma y transporte bordean los puertos. |
| Dependency Injection | createCore y constructores de Reservations, Payments, Tickets, Access y CachedCatalog | Producción compone adaptadores, pruebas inyectan dobles. |
| Cache-Aside y Decorator | CachedCatalog envuelve CatalogReader | Acierto, miss, coalescencia, fallo, TTL, invalidación y precio autoritativo. |
| Facade | IReservationsModuleFacade, ITicketsModuleFacade y demás contratos de módulo | Pagos confirma mediante Reservations y Access verifica mediante Tickets. |
| Transactional Outbox | PgPayments.record y publish | Confirmación y evento atómicos, despacho reintentable y boletos únicos. |
| Strategy | TicketSigner es una interfaz de política criptográfica inyectable, con una estrategia Ed25519 efectiva | No se acredita un selector de estrategias en ejecución, ni proveedores de pago reales. |

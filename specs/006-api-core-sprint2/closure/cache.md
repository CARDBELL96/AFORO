# Requisito 05 · Estrategia de caché

Cache-Aside se aplica solo a GET /api/v1/catalog/events. La clave es `aforo:catalog:v1:<espacio>:events`. El espacio usa el nombre de la base y se puede fijar con REDIS_CATALOG_NAMESPACE para separar entornos. REDIS_URL habilita el adaptador. REDIS_CATALOG_TTL_SECONDS vale 30 por defecto y admite de 1 a 300 segundos.

1. El lector consulta Redis y valida la estructura de la proyección. Un acierto devuelve el catálogo.
2. Ante ausencia, marca de invalidación, valor inválido o fallo, se consulta PostgreSQL. Durante el llenado, solicitudes simultáneas del mismo proceso comparten la consulta en curso.
3. La escritura Redis usa compare-and-set y TTL. La invalidación cambia la clave a una marca única con vencimiento. Una lectura iniciada antes de la marca no puede restaurar su copia anterior.
4. El seed invalida después del COMMIT. Después de una edición SQL directa, ejecuta `npm --prefix backend run cache:invalidate` con las mismas variables del servidor. Si Redis está caído al publicar, el seed informa el fallo y la proyección anterior queda limitada por su TTL. Las lecturas que coincidan con la ventana entre COMMIT e invalidación pueden ver la proyección previa.

La conexión no bloquea el arranque. La cola offline está desactivada, la cola local tiene un máximo de 256 comandos y cada operación tiene un presupuesto de 125 ms. El cliente se reconecta con espera acotada. Ante un fallo, el listado sigue usando PostgreSQL. Si PostgreSQL falla durante un miss o si falla una operación transaccional, la API devuelve su error técnico normal. Un hit puede seguir mostrando temporalmente la proyección pública. No se almacenan reservas, pagos, tokens ni datos personales.

GET /metrics/cache expone contadores por proceso. `hits / requests` mide la proporción servida por Redis. `misses` incluye datos ausentes, inválidos e indisponibilidad. `readFailures`, `writeFailures`, `sourceLoads` y `coalesced` permiten separar fallos, uso de PostgreSQL y solicitudes compartidas. Con caché deshabilitada, requests y sourceLoads crecen juntos. La latencia HTTP se mide externamente con k6.

```mermaid
flowchart LR
  Web["AFORO Web / Swagger"] --> HTTP["Adaptador HTTP"]
  HTTP -->|"Listado público"| Reader["Catalog · CachedCatalog"]
  Reader -->|"Puerto de caché"| RedisAdapter["Adaptador Redis · CAS y TTL"]
  RedisAdapter --> Redis[("Redis 7 · proyección volátil")]
  Reader -->|"Miss o fallo"| Catalog["Repositorio de catálogo"]
  HTTP --> Reservations["Reservations · caso de uso"]
  Reservations -->|"Consulta sector y precio"| Catalog
  Reservations -->|"Puerto de repositorio"| Inventory["Adaptador de inventario · FOR UPDATE"]
  HTTP --> Payments["Payments · fachada y outbox"]
  Payments -->|"Confirmación en memoria"| Reservations
  Catalog --> PG[("PostgreSQL 16 · autoridad")]
  Inventory --> PG
  Payments --> PG
  Seed["Seed o invalidación operativa"] -->|"Después de COMMIT"| RedisAdapter
```

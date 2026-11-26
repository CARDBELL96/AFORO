# Requisito 05 · PostgreSQL

`backend/schema.sql` define la clave compuesta del inventario por evento y sector y el CHECK que exige vendidos + retenidos ≤ capacidad. La reserva referencia esa fila y valida cantidad 1–4. La clave única comprador/solicitud protege la idempotencia de reserva. Pago tiene unicidad por reserva y comprador/clave. Tickets tiene unicidad por pedido/ordinal y Access por ticket admitido.

| Consulta | Soporte actual | Comportamiento |
|---|---|---|
| Inventario por sector | PK (event_id, sector_id) | SELECT FOR UPDATE en READ COMMITTED. Conserva el bloqueo hasta COMMIT o ROLLBACK. |
| Cupos del comprador | Índice comprador/evento | La lectura de cuotas se serializa con un bloqueo transaccional por comprador/evento, aun entre sectores distintos. |
| Expiración | Índices parciales por vigencia pendiente y sector | PostgreSQL fija la fecha a +600 s. El worker consulta vencimientos cada 2 s. Actualizar estado y devolver cupos sucede en la misma transacción. |
| Catálogo público | PK de evento y sector, slug único | Proyección de lectura con agregación JSON. La respuesta contiene precios informativos, sin disponibilidad ni contadores de inventario. |
| Pago, emisión y acceso | Restricciones únicas | Pago y outbox se confirman juntos. El despacho puede reintentarse. El registro de acceso dirime intentos concurrentes. |

El camino de reserva leía la misma fila bloqueada antes y después de liberar vencimientos. Ahora usa la lectura inicial y resta la cantidad que el repositorio acaba de liberar bajo el mismo bloqueo. Se eliminó un viaje SQL para cada reserva nueva, manteniendo las demás condiciones de la transacción. Los planes reales y estadísticas acumuladas se conservan en [PostgreSQL](evidence/postgres.txt). El volumen académico y los buffers calientes limitan su extrapolación. No se añadieron índices redundantes ni se alteró el pool de 20 conexiones.

La corrida histórica mostró rechazos TCP antes de la autorización, principalmente al abrir sesiones. Se amplió la cola solicitada a Node de 511 a 4096 para la API local. Windows puede imponer un límite efectivo distinto. La medición nueva incluye este cambio y el viaje SQL eliminado, por lo que la diferencia no se atribuye a una sola causa. Sobre un mismo sector, la serialización sigue siendo intencional para garantizar el aforo. En caso de rollback por rechazo, un vencimiento liberado dentro de esa operación también se revierte y el worker puede recogerlo en su siguiente ciclo.

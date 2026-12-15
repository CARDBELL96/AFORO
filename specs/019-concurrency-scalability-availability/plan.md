# Plan 019

## Auditoría del código

| Área | Evidencia y riesgo para medir |
| --- | --- |
| Reservas | `backend/src/modules/reservations/infrastructure/postgres.ts` bloquea una fila de inventario con FOR UPDATE. `backend/schema.sql` restringe saldo, cuota e idempotencia. Un sector caliente serializa escrituras. |
| Compra y pagos | El esquema restringe orden por reserva y claves por comprador. `modules/payments/infrastructure/postgres.ts` bloquea eventos de outbox. Evaluar carreras entre réplicas, duplicados y reintentos bajo espera de pool. |
| Emisión y Access | `modules/tickets/infrastructure/postgres.ts` deduplica por orden y ordinal. `modules/access/infrastructure/postgres.ts` deduplica por ticket. Medir resultados HTTP y confirmarlos en SQL. |
| Sesiones y Identity | `modules/identity/infrastructure/postgres.ts` persiste datos y deduplica correo. Comparar peticiones contra ambas réplicas con claves idénticas. Verificar efectos de límites de solicitudes durante registro. |
| Redis y pool | `backend/src/server.ts` configura 20 conexiones por proceso y timeout de conexión de 5 s. La caché se conecta de forma auxiliar. La sonda `/health` verifica tablas vía PostgreSQL. Medir saturación y tiempo observado de recuperación. |
| Servicios externos | `backend/src/server.ts` conecta adaptadores para correo y Mercado Pago según configuración. El laboratorio evita credenciales externas y mantiene la pasarela de prueba externa deshabilitada. |

## Orden de ejecución

1. Levantar Compose dedicado, aplicar migraciones y sembrar solo en la base aislada. Iniciar API Core en 4372 y 4373 y el proxy en 4371.
2. Ejecutar perfiles de lectura y contención con conjuntos independientes. Muestrear docker stats, pg_stat_activity y métricas del proceso. Validar reservas activas, ventas y saldo mediante SQL.
3. Ejecutar carreras de registro, expiración, pago, webhook y QR. Repetir con operaciones independientes y tráfico de Web, Studio y Access.
4. Bajo carga local, detener y recuperar una réplica, Redis y PostgreSQL por separado. Correlacionar errores y recuperación con reloj de la inyección. Confirmar las filas antes y después.
5. Dimensionar Azure a partir de observaciones. Probar min 1 y max 2 como propuesta, con umbral HTTP inicial de 20 por réplica sujeto a medición. Sondear inicio y disponibilidad con presupuesto de conexión explícito. Verificar límites efectivos de Neon y Upstash antes de escalar.

## Costes y disponibilidad

El script `scripts/cloud/Invoke-AforoAzure.ps1` configura máximo 1 réplica como valor del repositorio. Confirmar configuración efectiva en Azure con lectura autorizada antes de recomendar un cambio definitivo. Con dos réplicas y el pool actual, el máximo teórico de API Core pasa de 20 a 40 conexiones, sin incluir migraciones y otros clientes. Costear segundos activos/inactivos de vCPU y GiB, solicitudes, registros y transferencia, usando la tarifa de la región y el presupuesto de USD 35. La segunda réplica y la política de retención de logs cambian esa estimación. No se han verificado precios de la suscripción ni límites de los proyectos contratados.

- [Azure Container Apps · escalado](https://learn.microsoft.com/azure/container-apps/scale-app)
- [Azure Container Apps · facturación](https://learn.microsoft.com/azure/container-apps/billing)
- [Upstash Redis · límites y planes](https://upstash.com/pricing/redis)
## Topología del laboratorio

```mermaid
flowchart LR
  K[k6 y probes] --> P[Proxy local 4371]
  P --> A[API Core réplica 4372]
  P --> B[API Core réplica 4373]
  A --> DB[(PostgreSQL aislado)]
  B --> DB
  A -. Cache Aside .-> R[(Redis aislado)]
  B -. Cache Aside .-> R
```

Las dos instancias ejecutan el mismo monolito. El proxy omite instancias que no pasan la sonda de disponibilidad y no reintenta operaciones. La topología de producción y sus diagramas C4 permanecen vigentes.
### Estimación mensual de West US

Tarifa pública USD consultada el 5 de diciembre de 2026. vCPU-segundo activo USD 0,000024 e inactivo USD 0,000003, GiB-segundo USD 0,000003 y USD 0,40 por millón de solicitudes. Para 30 días con 0,5 vCPU y 1 GiB, el cómputo de una réplica es USD 11,66 si todo el tiempo es inactivo y USD 38,88 si todo el tiempo es activo, antes de franquicia. Con la franquicia mensual completa disponible, los escenarios extremos se aproximan a USD 10,04 y USD 33,48. Un máximo de dos réplicas con la segunda activa 100 horas agrega USD 5,40 antes de franquicia. Son estimaciones de cómputo, sin registros, red, impuestos ni servicios externos. La franquicia se comparte por suscripción y el extremo activo deja poco margen frente a USD 35.

Medir solicitudes por réplica, memoria, CPU, errores HTTP/TCP, espera de conexión, bloqueos de inventario, latencia SQL, backlog de outbox, ratio de aciertos y bypass de caché. Correlacionar con revisión y carga. Usar límites y alertas existentes sin aumentar recursos hasta contar con evidencias de staging autorizadas y el presupuesto de conexiones de Neon.

[Tarifas públicas Azure Retail Prices API](https://prices.azure.com/api/retail/prices) · [Franquicia y facturación de Container Apps](https://learn.microsoft.com/azure/container-apps/billing)
## Extensión diagnóstica

Mantener la evidencia anterior. `backend/load/matrix.cjs` alterna configuraciones por iteración, conserva el código de salida y reanuda entradas faltantes. El proxy envía encabezados HTTP de salto correctamente y usa keep-alive explícito. Mantener plazo de 5 s para la serie comparativa y aumentar el timeout solo en una corrida diagnóstica etiquetada. El runner de contención distingue TCP 1212, HTTP y aforo esperado, y coteja respuestas con retenciones persistidas. El caso directo evita el balanceador, manteniendo el mismo servidor HTTP y los mismos datos aislados.

El preloader de proceso se usa exclusivamente en el laboratorio. Captura RSS, CPU, retardo p95, solicitudes activas y sockets distintos. El observador mide pg_stat_activity y contadores de caché sin incluir tokens. EXPLAIN ANALYZE de consultas de lectura e invariantes se realiza en transacción de solo lectura. Los planes de muestras pequeñas no justifican un índice adicional.

### Perfiles Azure propuestos

| Perfil | Configuración condicionada a evidencia |
| --- | --- |
| Académico | Una réplica de 0,5 vCPU y 1 GiB en evaluación. Confirmar salud y alertas. |
| Moderado | Min 1 y max 2 como primera prueba controlada, umbral inicial HTTP 20 por réplica y presupuesto de pool separado de migraciones. |
| Lanzamiento | Min 2 durante ventana programada, max inicial 3 sujeto a staging, reserva con control de concurrencia; aumentar solo si caen espera y errores sin exceder Postgres. |
| HA | Mínimo dos instancias, evaluar redundancia zonal del entorno y recuperación de Neon/Upstash según plan y región. Dos pods comparten dependencias y no garantizan tolerancia a pérdida regional. |

Con el pool actual de 20 por proceso, los techos brutos para 1, 2, 3 y 5 réplicas son 20, 40, 60 y 100 conexiones. Las cuotas contratadas y RTT entre regiones requieren observación de los planes reales. Con la tarifa 019, cada hora activa extra de una réplica cuesta USD 0,054 antes de franquicia. Cien horas de una adicional son USD 5,40; dos adicionales en igual ventana son USD 10,80. Añadir registros, solicitudes, red y dependencias a la estimación. Se conserva la infraestructura.

# Sprint 2 · Implementación y validación arquitectónica

[Índice para la exposición](index.html)

25 de noviembre de 2026 · Rama dev

API Core ejecuta el corte académico catálogo → reserva en PostgreSQL → pago simulado → emisión individual → validación en línea. AFORO Web completa la compra y consulta los boletos emitidos en Wallet. [Guía de demostración](../quickstart.md) · [Swagger](swagger.png) · [Checkout](checkout-core.png) · [Wallet](wallet-core.png) · [Prueba REST](rest.json).

| Requisito docente | Estado | Evidencia |
|---|---|---|
| 1. Estilo | Implementado en el corte | Un proceso Node y seis módulos compuestos en backend/src/core.ts. Las llamadas entre módulos son en memoria. |
| 2. Enfoque | Implementado en el corte | Puertos en application, reglas puras en Reservations/domain y adaptadores PostgreSQL/criptografía/HTTP en la periferia. |
| 3. SDD | Implementado | [Especificación](../spec.md), [plan](../plan.md), [tareas](../tasks.md) y [auditoría inicial](audit.md). |
| 4. REST/OpenAPI | Implementado en el corte | Siete rutas documentadas, incluida la ruta alternativa de reserva, más Swagger y OpenAPI. Validación de DTO y respuestas 400, 401, 403, 404 y 409 según operación. |
| 5. BD/caché | PostgreSQL verificado, caché analizada | [PostgreSQL 16.15](postgres.txt) y comparación de inventario en k6. Redis queda pendiente como caché opcional e invalidable. |
| 6. SOLID y patrones | Implementado en el corte | Inversión de dependencias, adaptadores, fachadas, repositorios, unidad transaccional y Transactional Outbox. |
| 7. Jest/cobertura/CI | Pruebas locales verificadas, CI configurado | 7/7 Jest, 6 con PostgreSQL, 92,87 % de líneas y 81,64 % de ramas sobre el código compilado. 68/68 pruebas Web. El workflow ejecuta ambas suites con PostgreSQL 16 en GitHub Actions cuando se publique. [Jest](jest.txt) · [Cobertura](coverage-html/index.html) · [Web](web-check.txt). |
| 8. Calidad y carga | Medición parcial de escenarios | Se ejecutaron los seis escalones de k6. Se observó saturación de conexiones locales desde 500 VU. EAC-05 y el fallo real de pasarela quedan fuera del corte. |

El [QR ampliado](qr-core.png) se decodificó en Chrome con jsQR y coincide exactamente con el token emitido. La miniatura del boleto no se decodificó en esa prueba. Para la demostración usa «Ampliar QR».

## PostgreSQL e integridad

Reservations bloquea por fila de inventario mediante SELECT FOR UPDATE y serializa la cuota por comprador y evento incluso con solicitudes en sectores distintos. Cada cambio de reserva, vendido y retenido se confirma en una transacción READ COMMITTED. El CHECK de inventario aplica el invariante también en la base. PostgreSQL calcula el TTL de 600 s tras adquirir los bloqueos, con statement_timestamp para evitar que la espera consuma parte del plazo. El mantenimiento consulta expiradas cada 2 s y la ruta aplica la expiración al operar.

Payments confirma el pago simulado y escribe el outbox en la misma transacción que convierte retenidos en vendidos. El despacho reintentable crea boletos por pedido y ordinal. Tickets firma en Ed25519 con clave por evento. Access verifica la firma y la unicidad del ingreso, con resultado reproducible por intento. Las claves se guardan en PostgreSQL para esta demostración local y requieren custodia protegida para un despliegue real. Identity emite sesiones JWT por rol. FAN es una identidad de invitado local, por lo que la cuota aplica a esa identidad y aún falta un registro persistente de compradores.

El repositorio consulta PostgreSQL para inventario, cuota, expiración e idempotencia. Una futura caché de Redis 7 puede guardar proyecciones de lectura del catálogo, con TTL, invalidación y caída hacia PostgreSQL. En la corrida Redis estuvo fuera del camino crítico y no se midieron aciertos ni latencia de caché.

## k6 · ráfaga local

k6 1.6.1 en Windows y PostgreSQL 16.15 en la misma máquina. Cada VU inicia una sesión e intenta reservar una unidad del mismo sector. Cada escalón usa un evento aislado, con stock inicial igual a la mitad del número de VU. Latencias en ms para solicitudes de reserva. HTTP/s incluye sesión y reserva. Fallos iniciando sesión se cuentan como errores técnicos y quedan fuera de la latencia de reserva. La capacidad vendida quedó en cero en estos escenarios, dedicados exclusivamente a reservas.

| VU | Promedio | p95 | p99 | HTTP/s | Reservas | Rechazos de aforo | Errores técnicos | Disponibles inicial → final | Sobreventa |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 50 | 207.9 | 323.1 | 335.7 | 273.0 | 25 | 25 | 0 | 25 → 0 | 0 |
| 100 | 175.2 | 226.0 | 229.6 | 682.6 | 50 | 50 | 0 | 50 → 0 | 0 |
| 250 | 310.3 | 417.1 | 424.1 | 901.4 | 125 | 125 | 0 | 125 → 0 | 0 |
| 500 | 552.2 | 731.3 | 746.1 | 951.8 | 250 | 207 | 43 | 250 → 0 | 0 |
| 1000 | 655.6 | 1005.7 | 1026.1 | 1165.1 | 500 | 61 | 439 | 500 → 0 | 0 |
| 2000 | 1396.8 | 2069.5 | 2112.6 | 1116.8 | 1000 | 56 | 944 | 1000 → 0 | 0 |

[Gráfico de los seis escalones](k6/contencion.svg) · [Métricas e inventarios](k6/runs.json) · [Salida 2.000 VU](k6/k6-2000.txt).

- **EAC-01.** Se midió una ráfaga de sesión y reserva. El p95 de 2.069,5 ms a 2.000 VU supera 250 ms y el p99 de 2.112,6 ms supera 450 ms. La corrida duró segundos y no representa caudal sostenido ni rendimiento de producción. k6 registró rechazos de conexión loopback desde 500 VU. Su causa exacta en la pila local queda pendiente de perfilado.
- **EAC-02.** Cero sobreventas observadas. Los seis inventarios quedaron dentro del CHECK. PostgreSQL registró cero deadlocks en la lectura posterior. La meta de rechazo en menos de 300 ms no se verificó de forma aislada, ya que la métrica de latencia combina resultados de reserva.
- **EAC-03.** Jest midió el plazo al crear la reserva y adelantó expires_at en el esquema de prueba para comprobar liberación repetible y rechazo de pago vencido. Para observar liberación natural, conserva la sesión sin pagar diez minutos y consulta inventario.
- **EAC-04.** Reintento de pago y emisión única comprobados con pago simulado. Quedan pendientes fallo y recuperación de pasarela, webhooks y trazas de latencia de repetición.
- **EAC-05.** Validación en línea implementada. La operación offline y su reconciliación permanecen como diseño.
- **EAC-06.** Firma adulterada rechazada en Jest, carrera de ingreso con un solo ganador y segundo intento REST rechazado. Falta medir el tiempo en terminal físico.

## Balance

Se añadieron backend, configuración de CI, spec 006, guion, pruebas y evidencias. Web recibió el adaptador HTTP, el checkout integrado opcional, el proxy local y la conexión puntual de App, carrito y Wallet. Se preservaron catálogo visual, fotos, mapas, estilos aprobados, compra local F4, Studio, Access como cliente separado, ADR, documentación C4 y evidencia histórica. No se sustituyeron documentos previos. El corte integrado admite un sector por pedido y un titular ficticio común. Sin commits, merges ni push.

## Evidencia posterior al cierre

Esta corrida conserva la línea base previa a Redis. El [cierre de los requisitos 05 y 06](../closure/report.md) agrega Redis, la auditoría y nuevas mediciones.

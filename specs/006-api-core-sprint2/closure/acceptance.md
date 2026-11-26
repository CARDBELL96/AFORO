# Cierre de los requisitos 05 y 06

Complemento de la característica 006. Conserva ADR, diseño y resultados originales.

- C05. Las lecturas públicas usan Cache-Aside cuando Redis está configurado. Un fallo o valor inválido deriva a PostgreSQL. La consulta contractual de sector, cuota, precio y aforo no usa caché.
- C05. El plazo de reserva continúa en 600 segundos. Integridad por transacción y CHECK de inventario. Se elimina una consulta redundante bajo bloqueo si se demuestra equivalencia.
- C05. Medir catálogo con carga equivalente a caché activada y desactivada. Repetir la ráfaga de reservas en seis escalones y declarar límites y diferencias.
- C06. Auditar SOLID y patrones con referencias a código y pruebas. Segregar la lectura de sector y el listado público para que Reservations no dependa de operaciones ajenas.
- Validar en Jest, PostgreSQL, Redis, HTTP y frontend. Publicar cobertura, diagramas, matrices, reproducción y hallazgos sin reemplazar resultados previos.

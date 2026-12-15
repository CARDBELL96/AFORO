# 027 · Capacidad sostenida de AFORO

## Requisitos

- R1 · Mantener 5 000 VU durante 30 minutos efectivos desde un equipo privado separado del host de API, con 30 segundos previos de dispersión.
- R2 · Medir la degradación desde 20 hasta 2 segundos de pausa a 5 000 VU. Registrar caudal, latencia, errores, respuestas limitadas, pagos DEMO, presión de recursos e integridad SQL.
- R3 · Iniciar cada escalón desde el mismo inventario sintético de 200 eventos y 5 000 compradores. Verificar la huella del stock y conservar las bases de cada corrida.
- R4 · Ejecutar en el Compose privado de la fase 027. Conservar el monolito modular, los controles de acceso y la persistencia transaccional. Los ensayos no requieren endpoints ni credenciales de producción.

## Aceptación

- CA-01 · Stock inicial idéntico por sector, cero vendidos y cero retenidos.
- CA-02 · 30 minutos efectivos con evidencia de k6 en un host físico separado, p95 de lectura menor que 500 ms, p95 de transacción menor que 1 000 ms y error técnico menor que 1 %.
- CA-03 · Matriz real de pausas con el menor escalón aprobado, el primer incumplimiento y evidencia de invariantes. Una corrida en el mismo host aporta una línea base local.

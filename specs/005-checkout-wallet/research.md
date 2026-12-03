# Investigación F4

- QR actual: `TicketsModal.tsx` dibuja rectángulos constantes; es decorativo. Decisión: generador local dedicado y lector independiente en pruebas; no implementar un codificador manual. Fuentes primarias: https://github.com/kazuhikoarase/qrcode-generator (MIT), https://github.com/cozmo/jsQR (Apache-2.0).
- Idempotencia: usar un pedido por sesión; guardar recibo e instantáneas conjuntamente y reconciliar efectos recuperables. Evitar secuencias de efectos React que agregan boletos repetidamente. Bloqueo local entre pestañas cuando Navigator Locks esté disponible; límite explícito frente a almacenamiento manipulado o concurrencia distribuida.
- Persistencia: el parser de pases actual repuebla una lista vacía; corregir exclusivamente ese caso para que el borrado confirmado dure tras recarga. Preservar contratos de sincronización probados.
- Historial: mantener instantáneas previas y archivar las que carezcan de evento/fecha estructurada. Nunca deducir otro artista usando posición o índice.
- Descarga: SVG autónomo con QR vectorial, texto escapado y fotografía local incrustada cuando esté disponible; créditos y aviso incluidos. Sin librería PDF ni servidor.
- Alternativas descartadas: QR decorativo, pagos reales, contador reiniciado en cada montaje, generar pases desde callbacks de carrito, SSR/otro router, backend paralelo y almacenamiento de tarjeta/contactos.

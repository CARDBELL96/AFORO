# Sprint 2 · API Core y compra integrada

25 de noviembre de 2026 · Rama dev

- S2-01. El comprador consulta catálogo y selecciona un sector. Al iniciar la compra, API Core reserva de una a cuatro entradas durante 600 segundos.
- S2-02. La reserva serializa compradores sobre el mismo sector. Compras y reservas vigentes por comprador y evento cuentan para la cuota. Si no hay aforo, la API devuelve un rechazo de negocio y mantiene el inventario.
- S2-03. Una solicitud repetida con igual clave y contenido devuelve la misma reserva. Si cambia el contenido con la misma clave, se rechaza.
- S2-04. Un pago simulado confirma una reserva vigente, convierte cupos retenidos en vendidos y origina exactamente un boleto por unidad. Reintentar no duplica la emisión.
- S2-05. Un operador de demostración valida en línea un boleto firmado. Repetir el mismo intento devuelve su resultado. Otro intento sobre el mismo boleto no permite un segundo ingreso.
- S2-06. La API publica OpenAPI y Swagger. AFORO Web ofrece compra integrada como modo explícito y conserva la compra local existente.
- S2-07. Jest verifica reglas y PostgreSQL real. k6 distingue rechazos por aforo de errores técnicos, con inventario antes y después.

Alcance de la exposición: compra integrada de un sector por pedido, pago simulado y validación en línea. Registro de usuarios, pasarelas reales y reconciliación offline quedan fuera del corte.

## Cierre de 05 y 06

Ver los [criterios de aceptación del cierre](closure/acceptance.md) y el [informe final](closure/report.md).

## Revisión del contrato REST · 26 de noviembre de 2026

- S2-API-01. Las operaciones HTTP publicadas se agrupan por responsabilidad y describen los cuerpos, permisos, códigos de respuesta e idempotencia observables.
- S2-API-02. La revisión conserva las rutas, formatos y reglas que consumen Web y los escenarios del Sprint 2. El inventario distingue las operaciones de negocio, el soporte de Swagger y las capacidades internas sin ruta.
- S2-API-03. La matriz vincula cada operación con código, requisito y pruebas. Se valida el contrato publicado y se vuelve a ejecutar el flujo con PostgreSQL, incluidas las comprobaciones existentes de concurrencia.

[Informe de auditoría](api-rest/report.md) · [Matriz endpoint–módulo–SDD–prueba](api-rest/traceability.md).

## Decisión histórica · Culqi Sandbox descartado el 2 de diciembre de 2026

Reutilizar Payments. Culqi Checkout tokeniza en Web con llave pública TEST. El adaptador de salida de Core usa la llave secreta TEST, valida moneda PEN, importe desde la reserva y referencia de orden. Debe persistir idempotencia y estado confirmado antes de ordenar la emisión. Registrar una transacción de proveedor una vez y verificar contra su API cualquier notificación antes de cambiar el estado. Conservar el flujo académico simulado como respaldo. Probar respuestas aprobadas, rechazadas y comunicaciones ambiguas antes de publicar.

[Checkout de Culqi](https://docs.culqi.com/es/documentacion/checkout/v4).

## Mercado Pago Checkout Pro Sandbox · decisión del 2 de diciembre de 2026

Mercado Pago sustituye la propuesta Culqi para este ensayo. Se conserva el adaptador simulado. Checkout Pro vía Orders API se planifica como adaptador secundario de Payments, deshabilitado inicialmente. El navegador obtiene solo la URL de Checkout Pro.

- Core calcula importe PEN desde el hold, registra un intento único por reserva y conserva una clave UUID para reintentar la creación de la orden, incluso ante timeout. Guarda la referencia de AFORO, la cuenta vendedora esperada y el identificador Sandbox de Mercado Pago.
- Core verifica la firma HMAC del webhook orders_v2 con x-signature, x-request-id y el identificador del recurso según el formato oficial. Rechaza entradas inválidas. Consulta la orden en Mercado Pago con credenciales de prueba y compara identificadores, vendedor, país, moneda, monto total y monto pagado. Solo processed/accredited permite confirmar.
- Un pago tardío o una reserva ya cerrada debe quedar en conciliación, sin reabrir aforo ni emitir automáticamente. Un pago aprobado y válido confirma la reserva y persiste orden y outbox en una sola transacción. Los reintentos no pueden emitir dos veces.
- El flujo de retorno presenta el estado obtenido de Core. La URL de retorno y el cuerpo de la notificación carecen de autoridad para emitir.
- Las credenciales proceden de la sección de pruebas de Mercado Pago. El prefijo del token no se usa como evidencia de entorno. Antes de habilitar el adaptador se comprueba la identidad vendedora de prueba y se rechazan órdenes fuera de Sandbox.

[Crear una orden de Checkout Pro](https://www.mercadopago.com.pe/developers/en/docs/checkout-pro-orders/create-order) · [Notificaciones](https://www.mercadopago.com.pe/developers/es/docs/checkout-pro-orders/notifications) · [Estados](https://www.mercadopago.com.pe/developers/es/docs/checkout-pro-orders/payment-management/status/order-status).

## Extensión Sandbox de Checkout Pro Orders (Perú)

Con `AFORO_MERCADO_PAGO_TEST=1`, un comprador verificado puede abrir Checkout Pro para pagar una reserva vigente con los medios de prueba de Mercado Pago. AFORO conserva el flujo simulado como opción separada. Una reserva asociada a un intento de Mercado Pago se procesa únicamente por ese intento.

API Core emite boletos tras verificar la orden con la API de Orders y confirmar que pertenece al vendedor peruano configurado, corresponde a la reserva, está acreditada y coincide en importe PEN. Solo acepta identificadores de orden de prueba `ORDTST`. Las notificaciones requieren firma HMAC válida. Reintentos y notificaciones repetidas reutilizan la identidad de la operación. Una reserva vencida se conserva como vencida aunque la acreditación llegue tarde.

## Fortalecimiento de pruebas y cobertura

La suite completa requiere PostgreSQL local con una base exclusiva terminada en `_test` y Redis local. CI debe fallar si falta cualquiera de ambos servicios. Las pruebas cubren el recorrido HTTP entre Studio, Web y Access y los controles de administración, catálogo, pagos y admisión. Las pruebas del proveedor de pagos y del correo utilizan respuestas controladas. La medición de API Core incluye el arranque y remapea JavaScript a TypeScript mediante source maps. Metas de referencia: 80 % de sentencias, funciones y líneas, 70 % de ramas y 90 % de líneas de aplicación y dominio.

## Reportes visuales de pruebas para exposición

Los resultados de Node Test, Jest y Playwright se presentan mediante un índice HTML local con estado, duración y detalle por archivo. El recorrido E2E utiliza PostgreSQL local aislado, pagos académicos y control de roles. Los archivos HTML, JSON y LCOV deben proceder de una ejecución, identificar el commit base y distinguir las omisiones del modo rápido de las integraciones de la suite completa. Las evidencias compartibles deben ocultar códigos, credenciales y QR.

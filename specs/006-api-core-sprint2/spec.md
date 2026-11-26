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

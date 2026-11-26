# Contratos de cliente

`DemoCommercePort`: begin(lines, events, now, restart) con TTL inyectable en adaptador, inspect(lines, events, now), startPayment(method, scenario, attendees, now), finishPayment(now), getOrder(id). Operaciones síncronas persistidas bajo bloqueo local al confirmar desde UI. Funciones puras reciben reloj/identificador para pruebas.

`StoragePort`: getItem/setItem con lectura y escritura del documento validado en el adaptador. Si falla la escritura de aprobación, no se comunica pago aprobado ni se emiten entradas. Si falla la reconciliación posterior, el recibo guardado permite recuperarla al recargar y se muestra un aviso. El documento no contiene números de tarjeta, CVV, OTP ni credenciales.

Rutas UI: /checkout (carrito válido necesario); /compra/:orderId (recibo local o estado no encontrado). Wallet se abre desde navegación existente y confirmación; nunca sobre otro diálogo.

Contrato QR: identificador opaco con prefijo AFORO-DEMO; no nombres, email, ciudad ni precio. No firma de servidor. Descarga SVG local con el mismo QR.

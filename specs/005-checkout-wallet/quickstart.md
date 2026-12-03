# Comprobación F4

1. `npm --prefix frontend run dev -- --host 127.0.0.1 --port 4180` y abrir la ficha de The 1975.
2. Seleccionar sectores/cantidades, agregar al carrito y continuar compra; TTL solo aparece en checkout.
3. Introducir nombre/email/teléfono ficticios, nombres de asistentes y aceptar simulación. Elegir Tarjeta/Yape/Plin y escenario aprobado; procesar y comprobar confirmación, pedido y boletos individuales.
4. Recargar checkout antes de pagar: mismo vencimiento. Recargar en procesamiento: recuperar intento; recargar confirmación: mismo pedido sin boletos repetidos.
5. Escenario rechazado y reintento; pendiente sin emisión; expirado regresa al carrito conservándolo. Modificar carrito invalida sesión anterior.
6. Abrir Mis entradas; consultar próximas/historial, pase antiguo sin ruta, ampliar QR, volver con Escape, descargar SVG y eliminar con confirmación.
7. `npm run check`; ejecutar `node specs/005-checkout-wallet/evidence/validate.cjs` con Chrome instalado para capturas y escenarios en cinco anchos. Evidencias en index.html y validation.md.


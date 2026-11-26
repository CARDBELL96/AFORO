# Plan F4 — Compra DEMO y Wallet

Fecha: 2026-11-21 · Rama Git real: `dev` · Especificación: [spec.md](spec.md)

## Resumen
Extender React/TypeScript/Vite y router History API existentes. Carrito actual y límites se reutilizan; `lib/commerce/` concentra contratos, funciones puras y adaptador local. Checkout dedicado `/checkout`; confirmación `/compra/:orderId`; Wallet continúa accesible mediante el estado global de Mis entradas. No servicios ni endpoints nuevos.

## Contexto técnico
Persistencia de carrito/pases existente; sesión, intentos y pedidos en un documento local versionado. Importes calculados en céntimos. TTL inicial 600 segundos por fecha absoluta, reloj inyectable para pruebas. Al cambiar la huella de selección o caducar, checkout obliga a regresar al carrito; nunca crea silenciosamente otra sesión. Procesamiento persistido se recupera manualmente tras recarga. Identificadores con `crypto.randomUUID`; clave por sesión impide repetir pedido local. Finalización guarda pedido y boletos juntos antes de reconciliar Wallet/carrito. Navigator Locks cuando existe serializa operaciones entre pestañas del mismo navegador; no se prometen garantías de servidor.

## Comprobación constitucional
I: cliente DEMO desacoplado, sin backend paralelo ni microservicios. II: no bloqueo real; TTL solo en checkout y sin firmas ficticias. IV: avisos permanentes de simulación, sin cobro ni datos de tarjeta. III: estética F2.1/F3.1 y cinco anchos. V: especificación, plan, tareas, análisis y convergencia. Se conserva límite legado de carrito 8; se documenta integración futura de cuota backend 4. Compuertas satisfechas antes y después del diseño.

## Estructura y fases
1. Contratos y pruebas `frontend/src/lib/commerce/{contracts,demo,persistence,qr,wallet}.ts` y pruebas asociadas; no dependencias de React en funciones puras.
2. Adaptador DEMO con sesión, expiración, pago y pedido; almacenamiento centralizado y errores explícitos al no poder guardar una operación.
3. Conexiones puntuales en store y router; carrito refinado y retirada de emisión en taquilla/modal rápido.
4. `pages/Checkout.tsx`, `pages/Confirmation.tsx`, `components/TicketsModal.tsx`, `components/DigitalTicket.tsx`, `styles/commerce.css` importado al final. Datos de contacto solo en memoria; titulares ficticios guardados por boleto.
5. QR local con `qrcode-generator` (MIT); `jsQR` (Apache-2.0) solo como dependencia de desarrollo para demostrar decodificación independiente. Sin librería gráfica ni de formularios.
6. Pruebas oficiales y navegador, capturas antes/después, índice local e informe único de validación.

## Integración pendiente
Catalog aporta datos reales; Reservations devolverá sesión/expiración autoritativas; Payments enviará confirmación idempotente de servidor; Tickets devolverá instantáneas firmadas; Identity identificará al comprador; Access comprobará autenticidad/uso único. Los contratos son de cliente, no endpoints fingidos. Reemplazar adaptador DEMO al integrar, sin transformar sus promesas locales en garantías distribuidas.

## Validación
Pruebas de importes, selección, expiración exacta y recuperación, cambio de carrito, escenarios, doble confirmación, boletos por unidad, historial, borrado persistente y decodificación. Navegador en 1440/1024/768/390/360: compra individual/multisector/multievento, rechazo/reintento, pendiente, expiración, recarga, Wallet y descarga. Evidencias en `evidence/`; criterios y escenarios en quickstart.md. Sin reescribir pruebas previas ni alterar vistas preservadas.

## Refinamiento F4.1 — 2026-11-21
Cambios de presentación incrementales en Wallet/DigitalTicket y estilos acotados. Helpers puros para etiquetas y agrupación por evento/fecha/recinto, sin mutar registros. Se reutiliza final-credits.html y su manifiesto intactos: enlace contextual fuera de la foto del Hero y footer como acceso general. Sin nuevas fotos/dependencias. Pruebas anteriores conservadas, QR decodificado, registros comparados antes/después y cinco anchos revisados. No cambia el adaptador DEMO ni la lógica de compra.

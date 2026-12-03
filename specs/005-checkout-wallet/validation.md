# Validación y balance F4

Fecha: 2026-11-21 · Rama real: `dev` · Estado: 12/12 tareas ejecutadas. [Índice local de evidencias](evidence/index.html).

## Resultado

Carrito refinado y persistente, checkout dedicado con reserva temporal DEMO absoluta de 600 segundos, Tarjeta/Yape/Plin simulados, escenarios controlados y recibo recuperable. Confirmación aprobada emite un boleto individual por unidad y permite abrir Wallet. Se retiraron las emisiones directas de taquilla, carrito y modal rápido. Los nombres de asistentes se indican en checkout.

Wallet presenta fotografías y créditos, listado y boleto premium, próximas e historial, navegación móvil de listado a detalle/QR, ampliación, descarga SVG autónoma y eliminación confirmada. Los pases antiguos conservan título, artista, recinto e importe; los ausentes del catálogo no tienen enlaces inválidos. Borrar todos los pases permanece efectivo al recargar.

## Pruebas y revisión visual

- `npm run check`: salida 0. **66 pruebas ejecutadas, 66 aprobadas, 0 fallidas, 0 omitidas**. Incluye las 51 anteriores sin editar sus archivos y 15 nuevas para F4. TypeScript y Vite correctos. [Salida completa](evidence/check.txt).
- [Navegador](evidence/browser.json): flujo completo en **1440, 1024, 768, 390 y 360 px**, compra individual y compra de cuatro entradas de dos sectores y dos eventos (S/ 730), cantidades/importes exactos, persistencia y recarga sin duplicación. Cero errores JavaScript capturados y sin desbordamientos de documento, carrito ni Wallet.
- Escenarios ejecutados: pendiente sin emisión; rechazo sin emisión y reintento aprobado; doble clic con un pedido; recarga en procesamiento y reanudación manual; vencimiento absoluto tras recarga con retorno al carrito; cambio del carrito que invalida la sesión; vaciado global confirmado y estado vacío útil.
- [Comprobaciones complementarias](evidence/extra-browser.json): móvil 390 × 844, foco contenido en Wallet, navegación Escape, QR histórico decodificado, borrado de todos los pases conservado al recargar, descarga final con fotografía/créditos y recuperación ante error de catálogo. Ningún diálogo superpuesto.
- QR renderizado capturado en los cinco anchos y decodificado con un lector independiente: coincide con el identificador opaco guardado y no contiene datos personales. QR histórico también comprobado. Descarga [SVG final](evidence/ticket-download-final.svg), con fotografía incrustada y atribución/licencia en texto y metadatos.
- Capturas inspeccionadas: carrito, checkout, confirmación, Wallet/listado, boleto y QR; revisiones detalladas de escritorio, tablet y móvil. Antes/después real de Mis entradas en el índice. La comparación muestra las interfaces con sus datos DEMO de cada fase, no un estudio de usuarios.
- Fuente JetBrains Mono: archivo oficial convertido a contenedor WOFF sin alterar glifos; licencia OFL y huellas conservadas. Carga verificada en navegador; desapareció la advertencia de compilación. `base.css` permanece intacto.

## Spec Kit y convergencia

Especificación, plan, investigación, modelo, contratos, quickstart y lista de tareas creados con numeración 005. Plantilla y scripts oficiales de preparación/verificación utilizados; sin hooks de extensiones registrados. Lista de calidad: 8/8 comprobaciones satisfechas. Análisis cruzado: 13/13 requisitos tienen tareas; cero bloqueantes.

| Requisitos | Tareas y evidencia principal |
| --- | --- |
| FR-001/007 | T003/T007; carrito y retirada de emisión directa |
| FR-002/003/004 | T004/T008; formularios, TTL y escenarios |
| FR-005/006 | T004/T006/T009; idempotencia, reconciliación y emisión individual |
| FR-008/009/010/011 | T005/T006/T010; Wallet, histórico, QR, descarga y borrado |
| FR-012/013 | T004/T006/T011/T012; contratos, persistencia, responsive y conservación |

Convergencia final: 13 requisitos, 5 criterios de éxito, 3 historias, 12 tareas y las 5 comprobaciones constitucionales del plan revisados contra código/evidencias; sin trabajo pendiente dentro del alcance. Los límites de simulación son explícitos y no se clasifican como backend implementado.

## Integración pendiente y límites

- El frontend no bloquea inventario, no cobra, no autentica ni firma boletos. El TTL es una sesión DEMO local. Los estados aprobados/rechazados se eligen para demostrar el flujo.
- Idempotencia recuperable del mismo navegador, con bloqueo local entre pestañas cuando existe Navigator Locks. No equivale a idempotencia distribuida ni a transacciones PostgreSQL. El recibo y sus boletos se guardan juntos; un registro de reconciliación evita repetir consumo durante la recuperación normal entre las claves legadas.
- Se preserva el máximo legado de 8 por sector del carrito. Al integrar Reservations, el backend debe aplicar la cuota arquitectónica de 4 y sus invariantes autoritativas. No se ha cambiado ese ADR.
- Los contactos solo se mantienen en memoria y se vuelven a solicitar si se recarga antes de pagar; no se almacenan email, teléfono ni información financiera en pedidos. Los nombres ficticios de asistentes forman parte de las instantáneas de boletos.
- Los pases antiguos sin fecha estructurada se archivan y mantienen literalmente su fecha visible. Si no existe fotografía histórica, se muestra arte de archivo sin atribuir otra imagen/artista.
- Descarga local SVG, no PDF oficial. QR exclusivamente DEMO opaco y legible, sin firma de servidor ni validez de acceso real.
- Integración futura por contratos: Catalog consulta, Reservations reserva/expira, Payments confirma idempotentemente, Tickets emite/consulta, Identity identifica/autoriza y Access valida. No se añadieron endpoints ficticios ni código de backend.

## Balance de archivos

Modificados durante F4 (distintos de las modificaciones locales F1–F3.1 ya existentes):

- `frontend/src/App.tsx`, `frontend/src/router.tsx`: rutas de checkout y recibo.
- `frontend/src/components/CartDrawer.tsx`: carrito refinado y entrada formal al checkout.
- `frontend/src/components/TicketPicker.tsx`, `frontend/src/components/EventQuickModal.tsx`: retirada de emisión directa y traslado de asistentes al checkout.
- `frontend/src/components/TicketsModal.tsx`: nueva presentación Wallet; se mantiene su punto de acceso global.
- `frontend/src/lib/store.tsx`: validación de pases persistidos, lista vacía válida y reconciliación recuperable de pedidos.
- `frontend/src/styles/index.css`: importación del estilo acotado de F4.
- `frontend/package.json`, `frontend/package-lock.json`: `qrcode-generator` 2.0.4 (MIT) en ejecución y `jsqr` 1.4.0 (Apache-2.0) solo en desarrollo. Ambos necesarios para reemplazar QR decorativo y demostrar lectura real; sin librerías gráficas/PDF adicionales.
- `.specify/feature.json`: metadato de característica activa 005; se conserva el historial de especificaciones previas.

Conservados: **508 de los 516 archivos inventariados inicialmente**, sin eliminaciones; los ocho restantes son los archivos fuente de conexión enumerados arriba. El inventario incluye fuente, recursos públicos y especificaciones F1–F3.1. Ningún archivo de prueba preexistente cambió. Catálogo de 20 eventos, manifiestos/fotografías, Hero, Home, Cartelera, Explorar, mapas F3.1, Studio, Access, backend y documentación académica permanecen intactos. [Verificación de huellas](evidence/preservation.json).

No se proponen sustituciones ni eliminaciones históricas. Se descartaron únicamente capturas preliminares y un diagnóstico fallido creados dentro de esta intervención, conservando las capturas previas F3.1 y evidencias finales. Sin commits, merges ni push.

Archivos nuevos de implementación:
- `frontend/src/components/DigitalTicket.tsx`
- `frontend/src/pages/Checkout.tsx`
- `frontend/src/pages/Confirmation.tsx`
- `frontend/src/styles/commerce.css`
- `frontend/public/fonts/jetbrains-mono-medium.woff`
- `frontend/public/fonts/JetBrainsMono-OFL.txt`
- `frontend/public/fonts/jetbrains-mono-source.json`
- `frontend/src/lib/commerce/contracts.ts`
- `frontend/src/lib/commerce/demo.test.ts`
- `frontend/src/lib/commerce/demo.ts`
- `frontend/src/lib/commerce/integration.test.ts`
- `frontend/src/lib/commerce/persistence.ts`
- `frontend/src/lib/commerce/qr.test.ts`
- `frontend/src/lib/commerce/qr.ts`
- `frontend/src/lib/commerce/wallet.ts`

Archivos nuevos de especificación y evidencia (rutas relativas a la característica):
- `checklists/requirements.md`
- `contracts/commerce.md`
- `data-model.md`
- `evidence/before-hashes.json`
- `evidence/before.cjs`
- `evidence/browser.json`
- `evidence/cart-1024.png`
- `evidence/cart-1440.png`
- `evidence/cart-360.png`
- `evidence/cart-390.png`
- `evidence/cart-768.png`
- `evidence/check.txt`
- `evidence/checkout-1024.png`
- `evidence/checkout-1440.png`
- `evidence/checkout-360.png`
- `evidence/checkout-390.png`
- `evidence/checkout-768.png`
- `evidence/confirmation-1024.png`
- `evidence/confirmation-1440.png`
- `evidence/confirmation-360.png`
- `evidence/confirmation-390.png`
- `evidence/confirmation-768.png`
- `evidence/extra-browser.json`
- `evidence/extra-validate.cjs`
- `evidence/index.html`
- `evidence/payment-rejected.png`
- `evidence/preservation.json`
- `evidence/qr-1024.png`
- `evidence/qr-1440.png`
- `evidence/qr-360.png`
- `evidence/qr-390.png`
- `evidence/qr-768.png`
- `evidence/session-expired.png`
- `evidence/ticket-1024.png`
- `evidence/ticket-1440.png`
- `evidence/ticket-360.png`
- `evidence/ticket-390.png`
- `evidence/ticket-768.png`
- `evidence/ticket-download-1024.svg`
- `evidence/ticket-download-1440.svg`
- `evidence/ticket-download-360.svg`
- `evidence/ticket-download-390.svg`
- `evidence/ticket-download-768.svg`
- `evidence/ticket-download-final.svg`
- `evidence/validate.cjs`
- `evidence/wallet-1024.png`
- `evidence/wallet-1440.png`
- `evidence/wallet-360.png`
- `evidence/wallet-390.png`
- `evidence/wallet-768.png`
- `evidence/wallet-before-1440.png`
- `evidence/wallet-before-390.png`
- `plan.md`
- `quickstart.md`
- `research.md`
- `spec.md`
- `tasks.md`
- `validation.md` (este informe único).

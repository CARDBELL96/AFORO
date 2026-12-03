# F4.1 — Informe de pulido visual

Fecha: 2026-11-21. Refinamiento de F4 registrado en spec.md, plan.md y T013; sin nuevo sprint.

## Resultado

- Wallet ajustada al viewport con cabecera compacta, pestañas y cierre siempre accesibles. Listado y detalle usan scroll interno discreto; sin overflow horizontal. En 1440×900 y 1024×768 se comprobó el boleto y la descarga visibles completos. En móvil se permite desplazamiento natural sin ocultar contenido.
- Entradas agrupadas por concierto/fecha/recinto, con cantidades y selección individual por sector, titular y referencia abreviada. Los UUID originales siguen en los registros; no se modifican ni regeneran boletos. Se conservan búsqueda, historial, descarga, QR ampliado y borrado confirmado.
- Limpieza en la presentación de ticker, tarjetas, sectores, encabezados y botones. Se mantienen avisos de eventos ficticios/sin venta oficial, simulación del checkout, métodos de pago simulados, boletos sin validez y footer académico. Constantes, datos e identificadores internos permanecen intactos.
- Retirada la banda de atribución sobre la foto del Hero. Enlace discreto en la columna editorial y acceso general desde el footer. Se reutiliza `final-credits.html` con sus veinte fichas completas y manifiesto; no se descargó ni cambió ninguna fotografía.

La reubicación conserva el reconocimiento y el enlace a autor/obra/fuente/licencia/modificaciones en la sección existente. Se revisaron las condiciones de atribución razonable de [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/deed.es), [BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es), [BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/deed.es), [BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) y [BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es). Las licencias y restricciones originales no se alteran.

## Validación

- `npm run check`: **68 pruebas ejecutadas, 68 aprobadas, 0 fallidas, 0 omitidas**; TypeScript y Vite correctos. Las 66 pruebas anteriores se conservaron sin editar; dos nuevas verifican etiquetas/referencias y agrupación histórica sin mutación.
- Wallet comprobada en 1440, 1024, 768, 390 y 360 px: agrupación, selección individual, búsqueda por titular, historial, cancelación de borrado, descarga y decodificación del QR capturado. JSON de los cinco pases de prueba idéntico antes y después de consultar/descargar y recargar.
- Regresión F4 en cinco anchos: compra individual/multievento, cantidades e importes, emisión por unidad, doble clic, recarga y reanudación, rechazo/reintento, pendiente sin emisión, vencimiento y retorno al carrito, invalidación y vaciado confirmado. Sin errores JavaScript ni overflow accidental.
- Créditos: veinte secciones y veinte enlaces de licencia accesibles desde el footer. Hero sin banda superpuesta; capturas revisadas en escritorio y móvil.

[Capturas finales](index.html) · [Pruebas](check.txt) · [Wallet](browser.json) · [Compra](regression-browser.json) · [Integridad](preservation.json).

## Balance

Nuevos archivos de código: `frontend/src/lib/presentation.ts`, `frontend/src/lib/presentation.test.ts`, `frontend/src/lib/commerce/wallet-presentation.ts`, `frontend/src/styles/polish.css`. Nuevas evidencias y este informe dentro de `specs/005-checkout-wallet/refinement/`.

Modificados: Wallet/DigitalTicket para contenedor, agrupación y referencias; componentes/páginas enumerados en preservation.json exclusivamente para etiquetas y créditos; index.css para importar el pulido. spec.md/plan.md/tasks.md reciben un registro incremental de F4.1.

Conservados: todas las fotografías, SVG, manifiestos, créditos originales y dependencias; catálogo y datos, lógica del Hero, geometría de mapas, contratos/adaptador de compra, persistencia, generador QR y descarga, pruebas anteriores y evidencias F4. Studio, Access y backend intactos. Sin eliminaciones históricas ni sustituciones propuestas. Sin commits, merges ni push; rama dev.

Archivos fuente existentes modificados (lista exacta):
- `frontend/src/components/CartDrawer.tsx`
- `frontend/src/components/CategoriesMosaicSection.tsx`
- `frontend/src/components/Chrome.tsx`
- `frontend/src/components/DigitalTicket.tsx`
- `frontend/src/components/EventCard.tsx`
- `frontend/src/components/EventQuickModal.tsx`
- `frontend/src/components/FilterPanel.tsx`
- `frontend/src/components/Footer.tsx`
- `frontend/src/components/PeruDiscoverySection.tsx`
- `frontend/src/components/Photo.tsx`
- `frontend/src/components/PulseCatalogSection.tsx`
- `frontend/src/components/SearchOverlay.tsx`
- `frontend/src/components/TicketPicker.tsx`
- `frontend/src/components/TicketsModal.tsx`
- `frontend/src/components/VenueStageMap.tsx`
- `frontend/src/pages/Checkout.tsx`
- `frontend/src/pages/Confirmation.tsx`
- `frontend/src/pages/EventDetail.tsx`
- `frontend/src/pages/Events.tsx`
- `frontend/src/pages/Home.tsx`
- `frontend/src/styles/index.css`

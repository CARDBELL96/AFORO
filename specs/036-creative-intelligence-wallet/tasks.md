# Tareas · Spec Kit 036

## Fase 1 — Auditoría y Especificación
- [x] T01: Auditar `EventIntelligence.tsx`, `EventIdentity.tsx`, `media.tsx`, `DigitalTicket.tsx`, `TicketsModal.tsx` y `qr.ts`.
- [x] T02: Crear `spec.md`, `plan.md` y `tasks.md` en `specs/036-creative-intelligence-wallet/`.

## Fase 2 — Identidad Artística Generativa Declarativa (Studio)
- [x] T03: Crear `studio/src/lib/artistic-identity.ts` con las 8 familias artísticas (`urbana`, `electronica`, `alternativa`, `andina`, `tropical`, `acustica`, `cultural`, `festival`), paletas accesibles, composiciones diferenciadas portada/banner y controles seguros de recorte/contraste/superposición.
- [x] T04: Actualizar `studio/src/media.tsx` y `studio/src/pages/EventIdentity.tsx` (multi-formato `Escritorio | Móvil | Tarjeta | Boleto | Open Graph` + transparencia IA vs fotografía autorizada).

## Fase 3 — Creative Intelligence Workspace (Studio)
- [x] T05: Rediseñar `studio/src/pages/EventIntelligence.tsx` y crear `studio/src/styles/creative-workspace.css` (flujo 01–04, preview protagonista, panel contextual agrupado, comparación tripartita, refinamiento conversacional por campo, alternativas rápidas, historial con restauración, aplicación completa/parcial/reversible y skeletons Motion Studio 033).
- [x] T06: Añadir pruebas unitarias en `studio/tests/creative-workspace.test.mjs` y verificar `npm --prefix studio run build && npm --prefix studio test`.

## Fase 4 — Digital Wallet Experience (AFORO Web)
- [x] T07: Renovar `frontend/src/lib/commerce/qr.ts` (`ticketSvg` premium oscuro con QR 4-módulos intacto y verificable con `jsQR`).
- [x] T08: Rediseñar `frontend/src/components/DigitalTicket.tsx`, `frontend/src/components/TicketsModal.tsx` y crear `frontend/src/styles/wallet-experience.css` (boleto premium, carrusel multi-entrada `X de N`, vista ampliada QR, descarga SVG, versión imprimible `@media print`, skeletons y estados reales).
- [x] T09: Añadir pruebas unitarias de Wallet + escaneo real del SVG descargado con `jsQR` en `frontend/src/lib/commerce/wallet-experience.test.ts` y verificar `npm run check`.

## Fase 5 — Validación Integral, Playwright y Publicación
- [x] T10: Ejecutar pruebas Playwright en 6 resoluciones (360, 390, 768, 1024, 1440, 1920) con métricas LCP/CLS, capturas comparativas (sin QR reales ni PII) y verificación de compra DEMO tarjeta/Yape + Wallet multi-entrada.
- [x] T11: Publicar `studio.aforo.tech` y `aforo.tech` en Vercel (`Stage-AforoVercel.ps1` + `Publish-AforoVercel.ps1`).
- [x] T12: Verificar en vivo en producción (`studio.aforo.tech` con las 4 capacidades generativas, `aforo.tech` con Wallet + 200 eventos + Discover, y regresión de `access.aforo.tech`).

## Fase 6 — Trazabilidad y Cierre
- [x] T13: Consolidar `specs/036-creative-intelligence-wallet/resultados.md` con métricas antes/después, hashes publicados, evidencias y balance final sin `commit`, `push` ni `merge`.

## Fase 7 — Hotfix 036.1: Mobile Wallet Responsive
- [x] T14: Auditar estilos heredados (`web20.css`, `polish.css`, `commerce.css`), identificar causa raíz (`grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr) !important;` y `.w14-wallet__sidebar { display: flex !important; }`) y capturar evidencia ANTES en móvil real (`390×844` en `https://aforo.tech`).
- [x] T15: Implementar experiencia mobile-first (`<= 900px`) de vista única excluyente (lista O boleto), modal `100vw × 100dvh` con `env(safe-area-inset-*)`, encabezado sticky `← Mis entradas` + `Cerrar`, soporte botón Atrás (`popstate`), QR centrado y acciones a ancho completo, preservando 2 columnas en escritorio (`>= 901px`).
- [x] T16: Validar en 8 resoluciones (`320, 360, 375, 390, 412, 430, 768, 1440 px`) en Chromium y WebKit con auditoría por contenedor, decodificación `jsQR` de QR en pantalla y SVG descargado, y corregir prefijo duplicado en `resolveTicketGate`.
- [x] T17: Publicar hotfix en `https://aforo.tech` (`dpl_AuBi1H9SJJ5Vaev4f8LTXoNfWC1W`), verificar sesión autenticada móvil en producción y registrar comparativa antes/después en `resultados.md`.

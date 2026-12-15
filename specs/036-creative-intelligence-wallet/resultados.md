# Spec Kit 036 — Resultados: Creative Intelligence & Digital Wallet Experience

- **Fecha de cierre**: 2026-12-14 (UTC `2026-12-15T04:01Z`)
- **Rama de trabajo**: `dev` (sin commits, pushes ni merges automáticos)
- **Estado**: **VERIFICADO Y PUBLICADO EN PRODUCCIÓN**

---

## 1. Resumen de Implementación

### A. AFORO Intelligence — Creative Workspace (`studio/`)
- **Espacio de trabajo creativo rediseñado** ([`studio/src/pages/EventIntelligence.tsx`](../../studio/src/pages/EventIntelligence.tsx), [`studio/src/styles/creative-workspace.css`](../../studio/src/styles/creative-workspace.css)):
  - Flujo visual progresivo en 4 etapas (`01 Concepto > 02 Identidad > 03 Refinamiento > 04 Aprobación`).
  - Vista previa comercial protagonista fiel a la ficha pública de AFORO Web, con selector de comparación (`Propuesta editada`, `Propuesta generada`, `Borrador actual`).
  - Panel contextual agrupado por pestañas (`Identidad`, `Visual y color`, `Comercial`, `Historial`), refinamiento conversacional por campo individual sin alterar los demás, alternativas rápidas (nombre, eslogan, dirección), aplicación completa/parcial con confirmación explícita y botón reversible (`Deshacer aplicación`), e historial de propuestas restaurable dentro del borrador.
  - Skeletons ajustados a dimensiones finales y animaciones condicionadas a `@media (prefers-reduced-motion: no-preference)`.
  - Creación manual y editor de 8 etapas preservados sin regresiones.

### B. Identidad Artística Generativa Declarativa (`studio/`)
- **Sistema declarativo de 8 familias diferenciadas** ([`studio/src/lib/artistic-identity.ts`](../../studio/src/lib/artistic-identity.ts), [`studio/src/media.tsx`](../../studio/src/media.tsx), [`studio/src/pages/EventIdentity.tsx`](../../studio/src/pages/EventIdentity.tsx)):
  - Familias implementadas: `urbana`, `electronica`, `alternativa`, `andina`, `tropical`, `acustica`, `cultural` y `festival`, con composiciones diferenciadas para portada (`cover`) y banner (`banner`), paletas accesibles (`accessibleInkOn`) y cero HTML/CSS/JS/SVG arbitrario generado por el modelo.
  - Previsualización en 5 formatos (`Escritorio`, `Móvil`, `Tarjeta`, `Boleto`, `Open Graph`) y controles de encuadre/posición, contraste y opacidad de superposición para fotografías autorizadas.
  - **Transparencia de capacidades**: se declara explícitamente (`VISUAL_PROVIDER_CAPABILITY.supportsImageGeneration = false`) que `gemini-3.1-flash-lite` genera dirección artística estructurada (texto/JSON), no fotografías sintéticas; la imagen final proviene de fotografías autorizadas o composiciones declarativas seguras.

### C. AFORO Web — Digital Wallet Experience y Seguridad QR (`frontend/`)
- **Boleto digital editorial premium** ([`frontend/src/components/DigitalTicket.tsx`](../../frontend/src/components/DigitalTicket.tsx), [`frontend/src/components/TicketsModal.tsx`](../../frontend/src/components/TicketsModal.tsx), [`frontend/src/styles/wallet-experience.css`](../../frontend/src/styles/wallet-experience.css)):
  - Separación visual nítida entre zona comercial (portada 16:10, marca coral `aforo`, estado real, título, recinto/ciudad, cuadrícula 2×2 `FECHA`, `HORA`, `SECTOR`, `ACCESO` únicamente cuando está definido, titular e ID) y zona de validación separada por línea perforada con muescas laterales.
  - Navegación accesible entre múltiples boletos de una misma compra (`Entrada X de N`, botones Anterior/Siguiente, puntos indicadores y soporte de teclado `ArrowLeft`/`ArrowRight`), preservando QR e ID independientes por entrada.
  - Vista ampliada de QR sobre placa blanca pura (`#ffffff`), skeletons dimensionados, estados reales (`Entrada válida`, `Utilizada`, `Fecha pasada`, `Pase histórico`, `Cancelada`, `Inválida`) y hoja `@media print` limpia.
- **Descarga SVG coherente e íntegra** ([`frontend/src/lib/commerce/qr.ts`](../../frontend/src/lib/commerce/qr.ts)):
  - Preserva intacto `qrGeometry` (Ed25519 sin regenerar firmas, `#000000` sobre `#ffffff`, zona de silencio exacta de 4 módulos por lado, cero logos/overlays/degradados sobre el código).
  - Verificado mediante decodificación directa con `jsQR` a partir del `<path>` extraído del archivo SVG descargado ([`frontend/src/lib/commerce/wallet-experience.test.ts`](../../frontend/src/lib/commerce/wallet-experience.test.ts)).

---

## 2. Despliegues Publicados y Versiones

| Componente | Destino | Estado | Identificador / Digest |
|---|---|---|---|
| **AFORO Web** | `https://aforo.tech` | `READY` (Publicado) | `dpl_HWFWq2RoyK34drgVX6iPBcnQEDGc` (`aforo-lhp5hsb7c-cardbell.vercel.app`) |
| **AFORO Studio** | `https://studio.aforo.tech` | `READY` (Publicado) | `dpl_qcHUAm8Pbb8ZDUgxUNCzpfXzphWJ` (`aforo-studio-oicmjvi8r-cardbell.vercel.app`) |
| **AFORO Access** | `https://access.aforo.tech` | Sin cambios requeridos | `dpl_gks4tHKtxsZnCr8Vtoo2xTVZXWqz` (verificado sin regresión) |
| **API Core** | Azure Container Apps (`aforo-api-core`, `rg-aforo`) | Sin cambios requeridos | `v1.1.0` (`sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f`) |

---

## 3. Pruebas Automatizadas y Verificación en Producción

### 3.1 Pruebas Unitarias y de Compilación
- **Studio (`npm --prefix studio run build && npm --prefix studio test`)**: **`51/51` pruebas pasando**, `0` fallos, compilación `tsc -b && vite build` limpia.
- **Web (`npm run check`)**: **`92/92` pruebas pasando** (incluyendo decodificación `jsQR` del SVG descargado y regresión de inmutabilidad CSS US1), `0` fallos, `tsc --noEmit`, `vite build` y `verify-readiness.mjs` limpios.

### 3.2 Playwright en 6 Resoluciones (`specs/036-creative-intelligence-wallet/verify-036.cjs`)
Evidencia completa en [`evidencias/verify-036-report.json`](evidencias/verify-036-report.json):

| Resolución | Web LCP | Web CLS | Web Overflow X | Studio LCP | Studio CLS | Studio Overflow X | Errores |
|---|---:|---:|---|---:|---:|---|---:|
| `360×800` | `420 ms` | `0.0004` | `false` | `672 ms` | `0.0045` | `false` | `0` |
| `390×844` | `356 ms` | `0.0004` | `false` | `708 ms` | `0.0049` | `false` | `0` |
| `768×1024` | `400 ms` | `0.0010` | `false` | `708 ms` | `0.0135` | `false` | `0` |
| `1024×900` | `500 ms` | `0.0014` | `false` | `696 ms` | `0.0089` | `false` | `0` |
| `1440×900` | `436 ms` | `0.0022` | `false` | `764 ms` | `0.0032` | `false` | `0` |
| `1920×1080` | `364 ms` | `0.0017` | `false` | `748 ms` | `0.0036` | `false` | `0` |

- QR en Wallet verificado en DOM: `184×184 px`, `transform: none`, `filter: none`, `backgroundColor: rgb(255, 255, 255)`.
- Descarga SVG verificada: contiene `shape-rendering="crispEdges"`, `fill="#000000"` y marca `aforo`.
- `prefers-reduced-motion: reduce`: verificado (`true`).

### 3.3 Comparativa de Peso de Bundle (Antes 035 vs Después 036 — builds conectados)
| Artefacto | Antes (035) | Después (036) | Variación |
|---|---:|---:|---:|
| Web `index.js` (inicial, gzip) | `48.86 kB` | `48.88 kB` | `+0.02 kB` |
| Web `TicketsModal.js` (lazy, gzip) | `13.33 kB` | `15.37 kB` | `+2.04 kB` |
| Web `index.css` (gzip) | `39.53 kB` | `40.94 kB` | `+1.41 kB` |
| Studio `index.js` (inicial, gzip) | `81.26 kB` | `81.26 kB` | `0.00 kB` |
| Studio `Builder.js` (lazy, gzip) | `13.22 kB` | `15.97 kB` | `+2.75 kB` |
| Studio `index.css` (gzip) | `25.33 kB` | `27.73 kB` | `+2.40 kB` |

### 3.4 Verificación Autenticada en Producción
- **`https://studio.aforo.tech`** ([`evidencias/produccion/verify-prod-036.json`](evidencias/produccion/verify-prod-036.json)):
  - Login organizador real, Creative Workspace operativo (`workspaceVisible: true`).
  - Generación real con Gemini (`geminiGeneratedTitle: true`, `geminiGeneratedSlogan: true`).
  - Refinamiento individual de `Eslogan` preservando `Nombre` (`namePreservedOnSloganRefine: true`).
  - Comparación `Borrador actual` ↔ `Propuesta editada`, confirmación explícita y `Deshacer aplicación` (`explicitApprovalAndUndo: true`).
  - Aislamiento cross-org: `403`. Errores de página: `0`.
- **`https://aforo.tech`** ([`evidencias/produccion/verify-prod-036.json`](evidencias/produccion/verify-prod-036.json)):
  - Sesión autenticada de comprador: `6` boletos reales en `/api/v1/tickets/mine` (`200`), sin caché pública (`mineNoPublicCache: true`), Wallet renderizado (`.w36-pass`, captura con QR e IDs enmascarados), `0` errores de página.
  - Catálogo intacto: `200` eventos publicados (`intact200: true`) y `220` slugs OG regenerados.
- **`https://access.aforo.tech`** (`verify-access-prod.cjs`):
  - `55` asignaciones activas, compra DEMO fresca admitida (`firstAdmitted: true`), idempotencia verificada (`idempotentMatch: true`), rechazo de segundo ingreso (`duplicateAdmitted: false`) y rechazo de QR externo (`422 INVALID_TICKET`).

---

## 4. Impacto Arquitectónico (ADR y C4)
- **Sin impacto en fronteras arquitectónicas ni ADRs**: se conserva íntegramente el monolito modular (`ADR-001`), la arquitectura hexagonal (`ADR-002`), la integridad transaccional y Ed25519 (`ADR-003` / `ADR-005`) y los adaptadores generativos de `API Core v1.1.0`. No se requirieron migraciones de base de datos ni cambios en C1–C4.

---

## 5. Balance de Archivos

- **Creados**:
  - [`studio/src/lib/artistic-identity.ts`](../../studio/src/lib/artistic-identity.ts)
  - [`studio/src/styles/creative-workspace.css`](../../studio/src/styles/creative-workspace.css)
  - [`studio/tests/creative-workspace.test.mjs`](../../studio/tests/creative-workspace.test.mjs)
  - [`frontend/src/styles/wallet-experience.css`](../../frontend/src/styles/wallet-experience.css)
  - [`frontend/src/lib/commerce/wallet-experience.test.ts`](../../frontend/src/lib/commerce/wallet-experience.test.ts)
  - [`specs/036-creative-intelligence-wallet/spec.md`](spec.md)
  - [`specs/036-creative-intelligence-wallet/plan.md`](plan.md)
  - [`specs/036-creative-intelligence-wallet/tasks.md`](tasks.md)
  - [`specs/036-creative-intelligence-wallet/resultados.md`](resultados.md)
  - [`specs/036-creative-intelligence-wallet/verify-036.cjs`](verify-036.cjs)
  - [`specs/036-creative-intelligence-wallet/verify-prod-036.cjs`](verify-prod-036.cjs)
  - Evidencias (capturas sintéticas/enmascaradas, grabaciones `.webm` y reportes JSON) en [`specs/036-creative-intelligence-wallet/evidencias/`](evidencias/).
- **Modificados**:
  - [`studio/src/media.tsx`](../../studio/src/media.tsx)
  - [`studio/src/pages/EventIdentity.tsx`](../../studio/src/pages/EventIdentity.tsx)
  - [`studio/src/pages/EventIntelligence.tsx`](../../studio/src/pages/EventIntelligence.tsx)
  - [`studio/src/main.tsx`](../../studio/src/main.tsx)
  - [`frontend/src/lib/commerce/qr.ts`](../../frontend/src/lib/commerce/qr.ts)
  - [`frontend/src/components/DigitalTicket.tsx`](../../frontend/src/components/DigitalTicket.tsx)
  - [`frontend/src/components/TicketsModal.tsx`](../../frontend/src/components/TicketsModal.tsx)
  - [`frontend/src/styles/index.css`](../../frontend/src/styles/index.css)
- **Conservados sin cambios**:
  - `backend/` (`API Core v1.1.0`), `access/`, `frontend/src/styles/{base,editorial,explore,home}.css`, ADRs y diagramas C4 existentes, 200 eventos publicados y sus portadas.

---

## 6. Hotfix 036.1 — Mobile Wallet Responsive (`https://aforo.tech`)

- **Fecha de cierre**: 2026-12-14 (UTC `2026-12-15T04:28Z`)
- **Despliegue publicado**: `https://aforo.tech` → `dpl_AuBi1H9SJJ5Vaev4f8LTXoNfWC1W` (`https://aforo-fb9stxbwa-cardbell.vercel.app`)
- **Hashes publicados (Web conectado)**:
  - `index-DNqiNAWM.js` (`48.87 kB` gzip)
  - `TicketsModal-mVPMB1pB.js` (`15.72 kB` gzip)
  - `index-D4aKH7iC.css` (`42.06 kB` gzip)
- **Causa raíz identificada**:
  - En [`frontend/src/styles/web20.css`](../../frontend/src/styles/web20.css) (líneas 3263 y 3272), `.w14-wallet__layout` declaraba `grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr) !important;` y `.w14-wallet__sidebar` declaraba `display: flex !important;`, sobrescribiendo la regla móvil sin `!important` (línea 3853) y comprimiendo lista y boleto en dos columnas simultáneas (`130.625px` y `153.375px` en `390×844`).
- **Corrección aplicada**:
  - [`frontend/src/styles/wallet-experience.css`](../../frontend/src/styles/wallet-experience.css): arquitectura mobile-first (`<= 900px`) a pantalla completa (`100vw × 100dvh`) con áreas seguras (`env(safe-area-inset-*)`), vista única mutuamente excluyente (`data-view="list"` muestra solo lista; `:not([data-view="list"])` muestra solo boleto/QR), encabezado sticky compacto `← Mis entradas` + `Cerrar`, scroll vertical único sin contenedores anidados, QR centrado `min(196px, calc(100vw - 96px))` y acciones táctiles `>= 44px`. En escritorio (`>= 901px`) se preserva la distribución de dos columnas.
  - [`frontend/src/components/TicketsModal.tsx`](../../frontend/src/components/TicketsModal.tsx): botón sticky `← Mis entradas` / `← Boleto`, soporte al botón Atrás del dispositivo (`popstate`) y scroll al inicio al cambiar de vista.
  - [`frontend/src/components/DigitalTicket.tsx`](../../frontend/src/components/DigitalTicket.tsx) y [`frontend/src/lib/commerce/qr.ts`](../../frontend/src/lib/commerce/qr.ts): botón explícito `Ampliar QR` en acciones, carrusel compacto en `<= 359px` y eliminación de prefijo `"Puertas "` duplicado en `resolveTicketGate`.
- **Comparativa Antes vs Después en `https://aforo.tech` (`390×844` autenticado)**:
  - **Antes** ([`evidencias/hotfix-036-1/before-390.json`](evidencias/hotfix-036-1/before-390.json), [`before-mobile-390.png`](evidencias/hotfix-036-1/before-mobile-390.png)): `layoutCols = "130.625px 153.375px"`, `sidebarWidth = 130.625px` (texto y tarjetas cortados).
  - **Después** ([`evidencias/hotfix-036-1/prod-after-390.json`](evidencias/hotfix-036-1/prod-after-390.json), [`prod-after-mobile-390-list.png`](evidencias/hotfix-036-1/prod-after-mobile-390-list.png), [`prod-after-mobile-390-detail.png`](evidencias/hotfix-036-1/prod-after-mobile-390-detail.png)):
    - Lista: `layoutDisplay = "block"`, `sidebarWidth = 358px`, `detailDisplay = "none"`, `dialogOverflowX = false`.
    - Boleto: `sidebarDisplay = "none"`, `passWidth = 358px`, `passClippedRight = false`, `qrWidth = 196px`, `qrClippedRight = false`, `dialogOverflowX = false`, `backToListVerified = true`, `pageErrors = []`.
- **Matriz validada (`verify-mobile-wallet-036-1.cjs`, [`evidencias/hotfix-036-1/after-matrix-report.json`](evidencias/hotfix-036-1/after-matrix-report.json))**:
  - **Chromium**: `320, 360, 375, 390, 412, 430, 768, 1440 px` (8/8 pasando, `0` botones fuera de viewport, `0` `overflowX`, `screenQrDecoded = true`, `downloadDecodedMatch = true`).
  - **WebKit**: `320, 390, 430, 768, 1440 px` (5/5 pasando, `0` botones fuera de viewport, `0` `overflowX`, `screenQrDecoded = true`).
  - **Regresión Web (`npm run check`)**: **`93/93` pruebas pasando**, `0` fallos.
  - **Sin cambios en**: `backend/` (`API Core v1.1.0`), `studio/`, `access/`, base de datos ni contratos.

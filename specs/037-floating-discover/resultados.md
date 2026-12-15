# Spec Kit 037 — Resultados: Floating Discover Experience

- **Fecha de cierre**: 2026-12-15 (`2026-12-15T14:32Z`)
- **Rama de trabajo**: `dev` (sin commits, pushes ni merges automáticos)
- **Estado**: **VERIFICADO Y PUBLICADO EN PRODUCCIÓN**

---

## 1. Resumen de Implementación

1. **Eliminación de bloques inline**:
   - Se removió `<DiscoverBar />` de [`frontend/src/pages/Home.tsx`](../../frontend/src/pages/Home.tsx) y [`frontend/src/pages/Events.tsx`](../../frontend/src/pages/Events.tsx), devolviendo protagonismo total al Hero y la cartelera de 200 eventos.
   - El enlace `Discover` en [`frontend/src/components/Chrome.tsx`](../../frontend/src/components/Chrome.tsx) abre directamente el asistente flotante mediante el evento `aforo:open-discover`.
2. **Launcher flotante global y carga estrictamente diferida**:
   - [`frontend/src/components/FloatingDiscover.tsx`](../../frontend/src/components/FloatingDiscover.tsx) montado globalmente en [`frontend/src/App.tsx`](../../frontend/src/App.tsx): launcher fijo en esquina inferior derecha (Carbon `#14161b`, círculo Lime `#d8f36a`, icono brújula AFORO Discover, texto `Discover / ¿Buscamos un plan? ^`), mensaje de bienvenida discreto y temporal que nunca auto-abre el chat, y 4 estados (`closed`, `minimized`, `open`, `expanded`).
   - Carga el módulo conversacional [`frontend/src/components/FloatingDiscoverWidget.tsx`](../../frontend/src/components/FloatingDiscoverWidget.tsx) con `React.lazy` únicamente cuando el usuario lo abre por primera vez.
   - Se suprime automáticamente (`data-fd-suppressed="true"`) y minimiza sin perder el hilo cuando están activos Wallet, CartDrawer, SearchOverlay, EventQuickModal, AccountDialog o Checkout.
   - Aislamiento y privacidad: al cambiar `profile?.id` o cerrar sesión, limpia inmediatamente el historial, borrador y filtros en memoria sin persistir conversaciones en `localStorage` ni enviar QR, firmas o PII al modelo.
3. **Experiencia conversacional y diseño responsive**:
   - [`frontend/src/components/FloatingDiscoverWidget.tsx`](../../frontend/src/components/FloatingDiscoverWidget.tsx) y [`frontend/src/styles/floating-discover.css`](../../frontend/src/styles/floating-discover.css):
     - Reutiliza `POST /api/v1/catalog/discover` (`API Core v1.1.0`) y fallback determinista local sin inventar eventos, precios ni disponibilidad.
     - Historial de sesión preservado entre rutas SPA, refinamiento sucesivo, cancelación (`AbortController`), recuperación ante errores, nueva conversación, tarjetas de eventos reales con portada/fecha/recinto/precio, comparativa dentro del chat y barra plegable de filtros visuales integrados (**Ubicación**, **Presupuesto**, **Género**, **Fecha** y preferencias autorizadas).
     - Escritorio: ventana de `400px` (`open`) expandible a `740px` (`expanded`).
     - Móvil (`<= 768px`): launcher compacto + panel a pantalla completa adaptado a `window.visualViewport` (soporte teclado virtual), áreas seguras `env(safe-area-inset-*)`, soporte botón Atrás (`popstate`) + `Escape`, `prefers-reduced-motion` y cero `overflow-x: hidden` como parche.

---

## 2. Despliegue Publicado y Hashes

| Componente | Destino | Estado | Identificador / Hashes |
|---|---|---|---|
| **AFORO Web** | https://aforo.tech | `READY` (Publicado) | `dpl_29wbwa43qQ24wymYwuLsAQxnMvsr` (`https://aforo-klmblk77i-cardbell.vercel.app`) |
| **Bundle inicial JS** | `index-DePWEfJG.js` | Reducido (`-0.73 kB` gzip) | `175.70 kB` raw / **`48.14 kB` gzip** (antes `48.87 kB` gzip) |
| **Chunk lazy Discover** | `FloatingDiscoverWidget-CsXeC6RY.js` | Bajo demanda | `17.82 kB` raw / **`6.43 kB` gzip** (`0` descargas en carga inicial) |
| **Hoja de estilos** | `index-DJIKzNJ8.css` | Publicado | `248.09 kB` raw / `43.92 kB` gzip |
| **Studio / Access / API Core** | Sin cambios | Conservados | `API Core v1.1.0`, `studio.aforo.tech` (`036`), `access.aforo.tech` (`035`) |

---

## 3. Pruebas Automatizadas y Validación en Producción

- **Regresión Web (`npm run check`)**: **`97/97` pruebas pasando** (`0` fallos, incluyendo `floating-discover.test.ts` y regresión US1 de inmutabilidad CSS), `tsc --noEmit`, `vite build` y `verify-readiness.mjs` limpios.
- **Matriz Playwright en 8 resoluciones (`verify-037.cjs`, [`evidencias/verify-037-report.json`](evidencias/verify-037-report.json))**:
  - **Chromium (`320, 360, 375, 390, 430, 768, 1440, 1920 px`)**: 8/8 pasando, `lazyChunkLoadedOnDemand = true`, `openWidth = viewport` en móvil y `400px` (`740px` expandido) en escritorio, `preservedAfterNavigation = true`, `suppressedOnWallet = true`, `overflowX = false`, `outButtons = 0`, `pageErrors = []`. LCP `316–872 ms`, CLS `0` en `320/360/375/390/768` y `0.0028–0.005` en escritorio.
  - **WebKit (`320, 390, 430, 768, 1440 px`)**: 5/5 pasando, `CLS = 0`, `overflowX = false`, `outButtons = 0`, `lazyChunkLoadedOnDemand = true`, `preservedAfterNavigation = true`, `suppressedOnWallet = true`, `pageErrors = []`.
- **Verificación en vivo en https://aforo.tech (`verify-prod-037.cjs`, [`evidencias/prod-verify-037.json`](evidencias/prod-verify-037.json))**:
  - `inlineDiscoverRemoved: true`, `lazyLoadedOnDemand: true`.
  - Turno 1 (`Comparar eventos`): `HTTP 200`, `mode: "generative"` (Gemini real), `recommendations: 6`, `comparisonRows: 3`.
  - Turno 2 (`Opciones en Lima hasta S/ 150`): `HTTP 200`, `mode: "generative"`, `recommendations: 6`.
  - `turnsPreservedAfterNav: 2` (minimizar → `/eventos` → reabrir).
  - Móvil `390×844`: panel a pantalla completa (`385×832`), `suppressedOnMobileModal: true`, `pageErrors: []`.

---

## 4. Balance de Archivos

- **Creados**:
  - [`frontend/src/components/FloatingDiscover.tsx`](../../frontend/src/components/FloatingDiscover.tsx)
  - [`frontend/src/components/FloatingDiscoverWidget.tsx`](../../frontend/src/components/FloatingDiscoverWidget.tsx)
  - [`frontend/src/styles/floating-discover.css`](../../frontend/src/styles/floating-discover.css)
  - [`frontend/src/lib/discover/floating-discover.test.ts`](../../frontend/src/lib/discover/floating-discover.test.ts)
  - [`specs/037-floating-discover/spec.md`](spec.md), [`plan.md`](plan.md), [`tasks.md`](tasks.md), [`resultados.md`](resultados.md), [`verify-037.cjs`](verify-037.cjs), [`verify-prod-037.cjs`](verify-prod-037.cjs) y evidencias (capturas, `.webm` y JSON) en [`specs/037-floating-discover/evidencias/`](evidencias/).
- **Modificados**:
  - [`frontend/src/App.tsx`](../../frontend/src/App.tsx)
  - [`frontend/src/pages/Home.tsx`](../../frontend/src/pages/Home.tsx)
  - [`frontend/src/pages/Events.tsx`](../../frontend/src/pages/Events.tsx)
  - [`frontend/src/components/Chrome.tsx`](../../frontend/src/components/Chrome.tsx)
  - [`frontend/src/styles/index.css`](../../frontend/src/styles/index.css)
- **Conservados sin cambios**:
  - `backend/` (`API Core v1.1.0`), `studio/`, `access/`, `frontend/src/styles/{base,editorial,explore,home}.css`, catálogo de 200 eventos, pagos, Wallet, firmas Ed25519, ADRs y C4.

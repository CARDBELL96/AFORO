# Resultados — Fase 045 (Hotfix de Posicionamiento Inteligente de Discover en AFORO Web)

**Fecha**: 16 de diciembre de 2026  
**Estado**: **VERIFICADO EN CHROMIUM, WEBKIT Y PRODUCCIÓN (`https://aforo.tech`)**

---

## 1. Comparación ANTES vs. DESPUÉS (390 × 844 px)

| Métrica | ANTES (`antes-390.json`) | DESPUÉS (`validacion-045.json` / `produccion-verify-045.json`) |
|---|---|---|
| Barra de compra `.mobilebar` | `top: 772, bottom: 844` | `top: 772, bottom: 844` |
| Launcher Discover `.fd-launcher` | `top: 779, bottom: 830, left: 170, right: 376` | `top: 708, bottom: 760, left: 326, right: 378` (`52 × 52 px`) |
| Solapamiento con barra | **`true`** | **`false`** (`12 px` de separación superior) |
| Solapamiento con botón Comprar | **`true`** (tapado al 100 %) | **`false`** (`buyHitOk: true`) |
| Modo en barra móvil | Pill completo | Circular compacto `52 × 52 px` (`>= 44 × 44 px`) |
| Evidencia visual | [`antes-390-detalle.png`](evidencias/antes-390-detalle.png) | [`despues-mobile-390.png`](evidencias/despues-mobile-390.png) · [`produccion-aforo-tech-390.png`](evidencias/produccion-aforo-tech-390.png) |

---

## 2. Validación Automatizada (Unitaria + Chromium + WebKit)

- **`npm run check:web`**: `tsc --noEmit` OK, **`102 / 102` pruebas unitarias pasando** (97 previas + 5 nuevas en `launcher-position.test.ts`), `vite build` OK, `check:metadata` OK.
- **Matriz Playwright (`evidencias/validacion-045.json`)**:
  - **Chromium**: `9 / 9` viewports aprobados (`320, 360, 375, 390, 414, 430 px`, landscape `667×375`, tablet `768×1024`, desktop `1440×900`), `0` errores.
  - **WebKit**: `9 / 9` viewports aprobados (misma matriz), `0` errores.
  - **Interacciones en ambos motores**: apertura y cierre de Discover (`openAndClose: true`), arrastre táctil/mouse con acoplamiento magnético al borde izquierdo (`afterDragEdge: "left"`), persistencia en `localStorage` (`aforo:discover-launcher-pos:v1`) tras cambio de ruta (`/` y `/eventos/:slug`), adaptación a cambio de tamaño de ventana (`afterResizeHiddenOrSafe: true`) y restablecimiento por teclado (`resetEdge: "right"`).
  - **Compra DEMO móvil completa (390 × 844)**: `hiddenWhenPickerOpen: true`, `suppressedInCart: true`, `suppressedInCheckout: true`, `demoOrderCompleted: true` (`/compra/AFR-ORDER-...`), `suppressedInWallet: true`.

---

## 3. Publicación y Verificación en Producción (`https://aforo.tech`)

- **Despliegue Vercel (`aforo-web`)**: `dpl_GYfQgscsmYiZMcUSVtbjfzZRPTDs` (`https://aforo-81mi2m8ay-cardbell.vercel.app` ➔ aliased a `https://aforo.tech`, `readyState: "READY"`).
- **Verificación en vivo (`evidencias/produccion-verify-045.json`)**:
  - URL probada: `https://aforo.tech/eventos/the-1975-aforo-sessions` en `390×844`.
  - `overlapsBar: false`, `overlapsBuyButton: false`, `buyHitOk: true`, `compact: true`, `draggedEdge: "left"`, `hiddenWhenPickerOpen: true`, `suppressedInCart: true`, `pageErrors: []`.
- **Alcance estricto preservado**: Studio, Access, API Core, bases de datos, contratos y videos académicos/comerciales permanecen intactos.

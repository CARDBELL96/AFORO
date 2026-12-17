# Fase 045 — Hotfix de Posicionamiento Inteligente y Arrastrable de Discover (AFORO Web)

**Fecha**: 16 de diciembre de 2026  
**Alcance**: Exclusivamente **AFORO Web** (`apps/web/`). Sin modificaciones en Studio, Access, API Core, bases de datos, contratos ni entregables audiovisuales.

---

## 1. Problema Detectado en Producción Móvil

En dispositivos móviles (`< 1020 px`), el launcher flotante de **AFORO Discover** (`.fd-launcher`, fijo en `bottom: 0.85rem; right: 0.85rem; z-index: 95`) se superponía directamente sobre la barra inferior de compra (`.mobilebar`, `z-index: 40`), cubriendo por completo el botón principal (`Ver entradas` / `Comprar`).

- **Evidencia ANTES (390×844)**: `bar.top = 772`, `buyBtn = [223..374, 784..832]`, `launcher = [170..376, 779..830]`, `overlapsBar: true`, `overlapsBuyButton: true` ([`evidencias/antes-390-detalle.png`](evidencias/antes-390-detalle.png)).

## 2. Requisitos Funcionales y de Usabilidad

- **RF-045-01 (Prevención automática de colisiones)**: Detectar y respetar automáticamente `.mobilebar`, paneles de selección de entradas (`.ticket-panel.is-open`), hojas de filtros (`.sheet`), drawers/carrito (`.drawer`), Checkout, Wallet, modales (`dialog[open]`, `[aria-modal="true"]`), menús, teclado virtual (`visualViewport`), safe areas (`env(safe-area-inset-*)`) y navegación inferior del navegador.
- **RF-045-02 (Reposicionamiento y modo compacto)**: Cuando exista una barra inferior de compra en móvil/tablet (`< 1020 px`) o el espacio sea reducido, reposicionar Discover automáticamente por encima de la barra en formato circular compacto (`52 × 52 px`, cumpliendo mínimo táctil `>= 44 × 44 px`). Si no existe espacio seguro o hay un overlay bloqueante/teclado virtual activo, ocultar temporalmente el launcher conservando la posición preferida para recuperarla después.
- **RF-045-03 (Arrastre y acoplamiento magnético)**: Permitir arrastrar Discover por gestos táctiles y mouse (Pointer Events con seguimiento global en `window` y `touch-action: none` acotado exclusivamente al launcher), acoplar magnéticamente al borde lateral más cercano (`left` o `right`), diferenciar toque de arrastre (`umbral 8 px`), y persistir únicamente la preferencia geométrica `{ edge, yRatio }` en `localStorage` (`aforo:discover-launcher-pos:v1`) sin almacenar conversaciones.
- **RF-045-04 (Accesibilidad y motion)**: Control completo por teclado (`ArrowUp/Down/Left/Right`, tecla `R`/`0` y botón discreto para restablecer posición), anuncios `aria-live="polite"`, y respeto estricto de `prefers-reduced-motion`.

## 3. Criterios de Aceptación

- **CA-01**: `0` solapamientos con `.mobilebar` y `buyHitOk === true` (`elementFromPoint` impacta el botón de compra) en Chromium y WebKit para `320, 360, 375, 390, 414, 430 px`, landscape, tablet y desktop.
- **CA-02**: Compra DEMO móvil completa verificada en Chromium y WebKit sin obstrucción de Discover en selección de entradas, carrito, checkout ni Wallet.
- **CA-03**: Arrastre, acoplamiento magnético, persistencia entre rutas/recargas, adaptación a resize y restablecimiento por teclado verificados en ambos motores.
- **CA-04**: `npm run check:web` en verde (`102/102` tests), publicación en Vercel (`https://aforo.tech`) verificada en vivo, PR a `main` aprobado por CI y ramas sincronizadas.

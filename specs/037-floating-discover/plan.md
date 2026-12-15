# Plan Técnico · Spec Kit 037 — Floating Discover Experience

## 1. Arquitectura de Componentes (`frontend/`)
- **`frontend/src/components/FloatingDiscover.tsx`** (ligero, incluido en shell `App.tsx`):
  - Renderiza el launcher fijo inferior derecho (`closed` / `minimized`), mensaje de bienvenida discreto y temporal (auto-oculta tras 7s o al cerrar, nunca auto-abre el chat).
  - Gestiona visibilidad segura (`suppressed` cuando Wallet, Cart, Search, QuickModal, Auth o Checkout están activos) para evitar solapamientos.
  - Mantiene el estado de conversación en memoria (preservado entre rutas SPA) y lo limpia automáticamente cuando cambia `user?.id` o al cerrar sesión.
  - Carga `FloatingDiscoverWidget` con `React.lazy` únicamente cuando el usuario abre el asistente por primera vez.
- **`frontend/src/components/FloatingDiscoverWidget.tsx`** (chunk lazy dedicado):
  - Panel flotante (`open` 400px / `expanded` 760px en escritorio; `100vw × 100dvh` con `visualViewport` en móviles `<= 768px`).
  - Encabezado con identidad `aforo discover`, estado del motor (`Gemini + catálogo verificado` o `fallback determinista`), acciones: nueva conversación/limpiar, minimizar, expandir/contraer (escritorio) y cerrar.
  - Barra plegable de filtros visuales integrados: **Ubicación (ciudad)**, **Presupuesto máximo (S/)**, **Género**, **Ventana de fecha** (`any`, `weekend`, `week`, `month`) y toggle opcional `Usar mis gustos`.
  - Hilo conversacional con turnos sucesivos, estado de generación + botón `Cancelar`, recuperación ante errores (`Reintentar` + `Buscar en cartelera`), tarjetas de eventos reales (portada, fecha, ciudad/recinto, precio, acceso a ficha), comparativa responsive dentro del chat y sugerencias contextuales (`followUps`).
  - Compositor inferior siempre accesible (incluso con teclado virtual abierto en móvil) y soporte `Enter` / `Esc` / botón Atrás (`popstate`).
- **`frontend/src/styles/floating-discover.css`**:
  - Importado al final de `frontend/src/styles/index.css`.
  - Paleta Carbon (`#14161b`), Coral (`#ff5538`), Lime (`#d8f36a`), áreas seguras `env(safe-area-inset-*)`, `prefers-reduced-motion`, y tablas comparativas convertidas a tarjetas en `<= 480px`.
- **Limpieza del flujo principal**:
  - Remover `<DiscoverBar />` de `Home.tsx` y `Events.tsx`.

## 2. Validación y Despliegue
- Pruebas unitarias en `frontend/src/lib/discover/floating-discover.test.ts` + `npm run check`.
- Auditoría Playwright en 8 resoluciones (`320, 360, 375, 390, 430, 768, 1440, 1920 px`) en Chromium y WebKit verificando contenedores internos, convivencia con Wallet y Checkout, navegación entre rutas, minimización/expansión, lazy loading real, LCP/CLS y peso antes/después.
- Publicación en `https://aforo.tech` (`Stage-AforoVercel.ps1` + `Publish-AforoVercel.ps1`) y verificación en vivo con consultas generativas reales a Gemini.

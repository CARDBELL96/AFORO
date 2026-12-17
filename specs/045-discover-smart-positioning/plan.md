# Plan Técnico — Fase 045 (Discover Smart Positioning)

## Verificación Constitucional

- **Principios I–V**: Cumplidos. Cero cambios en arquitectura hexagonal, backend, contratos o dependencias externas.
- **Privacidad (Fase 037 preservada)**: `FloatingDiscover.tsx` y `FloatingDiscoverWidget.tsx` siguen sin almacenar conversaciones ni datos de sesión en `localStorage`. El módulo dedicado `apps/web/src/lib/discover/launcher-position.ts` persiste exclusivamente `{ edge, yRatio }`.

## Arquitectura del Cambio (`apps/web/`)

1. **`apps/web/src/lib/discover/launcher-position.ts`** *(nuevo)*:
   - Motor puro y testeable en Node (`computeLauncherPlacement`, `snapToNearestEdge`, `rectsOverlap`, `loadLauncherPreference`, `saveLauncherPreference`, `clearLauncherPreference`).
   - Evalúa safe areas, `visualViewport`, header `.chrome`, barras inferiores, obstáculos arbitrarios y overlays bloqueantes; degrada a modo circular compacto (`52 × 52 px`) u ocultamiento temporal sin sobrescribir la preferencia del usuario.
2. **`apps/web/src/components/FloatingDiscover.tsx`** *(modificado)*:
   - Observa DOM (`MutationObserver`), layout (`ResizeObserver`), `visualViewport`, cambios de ruta (`useRoute`) y foco/teclado virtual.
   - Implementa arrastre con Pointer Events usando listeners globales en `window` durante el gesto para evitar pérdida de seguimiento en movimientos rápidos, con umbral de `8 px` para distinguir toque vs. arrastre.
   - Añade soporte de teclado (`Arrow*`, `R`/`0`), botón discreto de restablecimiento y anuncios `aria-live`.
3. **`apps/web/src/components/FloatingDiscoverWidget.tsx`** *(modificado mínimo)*:
   - Agrega botón opcional en el header del panel para restablecer la posición del launcher cuando el usuario la personalizó.
4. **`apps/web/src/styles/floating-discover.css`** *(modificado)*:
   - Variables `--fd-sat/sab/sal/sar` para lectura de safe areas, posicionamiento GPU (`translate3d`), modo compacto circular de `52 × 52 px`, `touch-action: none` únicamente en `.fd-launcher`, y transiciones condicionadas a `@media (prefers-reduced-motion: no-preference)`.
5. **`apps/web/src/lib/discover/launcher-position.test.ts`** *(nuevo)*:
   - 5 pruebas unitarias cubriendo colisiones con `.mobilebar`, todos los anchos `320–430 px`, desktop, ocultamiento por overlay/teclado/espacio insuficiente y `snapToNearestEdge`.

# Tareas · Spec Kit 037 — Floating Discover Experience

## Fase 1 — Auditoría y Especificación
- [x] T01: Auditar `DiscoverBar.tsx`, `DiscoverPanel.tsx`, `Home.tsx`, `Events.tsx`, `App.tsx` y `lib/discover/client.ts`.
- [x] T02: Crear `spec.md`, `plan.md` y `tasks.md` en `specs/037-floating-discover/`.

## Fase 2 — Implementación Floating Discover (AFORO Web)
- [x] T03: Crear `frontend/src/components/FloatingDiscover.tsx` (launcher ligero, estados closed/minimized/open/expanded, bienvenida discreta temporal, aislamiento de sesión, convivencia con modales/checkout y lazy loading bajo demanda).
- [x] T04: Crear `frontend/src/components/FloatingDiscoverWidget.tsx` (chat conversacional completo, filtros visuales ciudad/presupuesto/género/fecha, tarjetas reales, comparativa responsive, cancelación, recuperación, nueva conversación y soporte teclado virtual `visualViewport` + `popstate`).
- [x] T05: Crear `frontend/src/styles/floating-discover.css` e importarlo en `frontend/src/styles/index.css`.
- [x] T06: Eliminar `<DiscoverBar />` de `Home.tsx` y `Events.tsx`, conectar enlace del header en `Chrome.tsx` y montar `<FloatingDiscover />` globalmente en `App.tsx`.
- [x] T07: Añadir pruebas unitarias en `frontend/src/lib/discover/floating-discover.test.ts` y verificar `npm run check`.

## Fase 3 — Validación Multi-Navegador y Multi-Resolución
- [x] T08: Ejecutar auditoría Playwright en 8 resoluciones (`320, 360, 375, 390, 430, 768, 1440, 1920 px`) en Chromium y WebKit con verificación por contenedor interno, lazy chunk bajo demanda, convivencia con Wallet/Checkout, persistencia entre páginas, LCP/CLS y capturas/grabación.

## Fase 4 — Publicación y Verificación en Producción
- [x] T09: Publicar `aforo-web` en `https://aforo.tech` mediante Vercel (`dpl_29wbwa43qQ24wymYwuLsAQxnMvsr`) y verificar en vivo con consultas generativas reales, comparación de eventos y convivencia móvil.
- [x] T10: Consolidar `specs/037-floating-discover/resultados.md` con métricas antes/después, deployment ID, hashes, evidencias y balance final sin `commit`, `push` ni `merge`.

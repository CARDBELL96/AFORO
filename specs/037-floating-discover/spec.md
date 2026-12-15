# Spec Kit 037 — Floating Discover Experience

- **Fecha**: 2026-12-15
- **Estado**: En ejecución
- **Alcance**: `frontend/` (AFORO Web — `https://aforo.tech`). Sin cambios en `studio/`, `access/` ni `backend/` (`API Core v1.1.0`).

## 1. Problema
Actualmente AFORO Discover se renderiza como un bloque inline de gran altura (`DiscoverBar`) en la página principal (`Home.tsx`) y en la cartelera (`/eventos`, `Events.tsx`), desplazando los eventos y restando protagonismo a la cartelera editorial.

## 2. Objetivos
1. Eliminar los bloques inline de `DiscoverBar` en `Home.tsx` y `Events.tsx` para recuperar el espacio vertical para los eventos.
2. Integrar **AFORO Discover** como un **asistente conversacional flotante global** montado en `App.tsx`, con launcher fijo en la esquina inferior derecha (`Discover / ¿Buscamos un plan?`) coherente con la identidad Carbon, Coral y Lime de AFORO.
3. Soportar los 4 estados: `closed`, `minimized`, `open` (`380–420px` en escritorio, pantalla completa `100dvh` en móvil) y `expanded` (ampliado en escritorio), sin abrirse automáticamente y con carga estrictamente diferida (`React.lazy`) del módulo conversacional.
4. Conservar historial y contexto al navegar entre páginas de AFORO Web, aislar conversaciones por cuenta y limpiar automáticamente todo contexto al cambiar o cerrar sesión.
5. Integrar controles visuales de filtro (ubicación, presupuesto, género y fecha), tarjetas reales de eventos, comparativa dentro del chat, sugerencias contextuales, cancelación, recuperación ante errores y nueva conversación.
6. Garantizar convivencia limpia sin interferir con Wallet, Checkout, CartDrawer, SearchOverlay, EventQuickModal ni navegación móvil, aplicando las lecciones del hotfix Wallet 036.1 (auditoría por contenedor interno, soporte de teclado virtual vía `visualViewport`, botón Atrás `popstate`, áreas seguras y cero recortes desde 320px hasta 1920px).
7. Reutilizar el contrato real de `POST /api/v1/catalog/discover` y fallback determinista local sin inventar eventos, precios ni disponibilidad.

## 3. Restricciones no negociables
- Preservar monolito modular, arquitectura hexagonal, catálogo de 200 eventos, pagos, Wallet y firmas Ed25519.
- No modificar `frontend/src/styles/{base,editorial,explore,home}.css` (regresión US1).
- No enviar QR, firmas, documentos ni datos privados al modelo generativo ni persistir conversaciones sensibles en `localStorage`.
- No realizar `git commit`, `git push` ni `git merge`.

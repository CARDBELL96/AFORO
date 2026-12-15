# Spec Kit 029 — Revisión Visual y Funcional Integral de Administrador Plus (AFORO Studio)

- **Estado**: Verificado (pendiente de revisión del Product Owner para commit/despliegue)
- **Fecha**: 2026-12-11
- **Rama**: `dev`
- **Alcance**: `studio/` (Administrador Plus) y `backend/src/modules/catalog/infrastructure/studio-http.ts` (estado real no sensible de integraciones en `/api/v1/studio/admin/overview`).
- **Restricciones cumplidas**:
  - Se preservan íntegramente todos los cambios locales pendientes de Spec Kit 028.
  - Se respeta la Constitución, el estilo Monolito Modular (ADR-001) y la Arquitectura Hexagonal (ADR-002).
  - Sin despliegue, sin commit, sin push y sin merge automático.
  - Honestidad técnica: cero métricas inventadas y cero secretos expuestos.

---

## 1. Diagnóstico Estructural (Causas Raíz en Producción)

La inspección de código y la captura inicial (*antes*) con Playwright sobre las 6 resoluciones (`360`, `390`, `768`, `1024`, `1440`, `1920` px) revelaron **42 incidencias automáticas** atribuibles a 4 causas estructurales:

1. **Colisión CSS global no encapsulada (`studio/src/styles.css:1297`)**:
   - La hoja global definía `td { white-space: nowrap; }`.
   - `admin-plus.css` activaba `table-layout: fixed`, restableciendo `white-space: normal` solo en `th`, por lo que todos los `td` heredaban `white-space: nowrap` con `overflow: visible`.
   - Consecuencia directa: los nombres extensos de eventos invadían físicamente la columna y etiqueta `Publicado`/`Borrador` (hasta `634 px` de desborde), y las acciones, correos y fechas en Actividad y Auditoría se superponían entre columnas.
2. **Deformación de etiquetas de estado (`admin-plus.css:1070` y `1074`)**:
   - Un bloque de sobrescritura posterior cambió `.admin-badge` a `white-space: normal` y aplicó `overflow-wrap: anywhere` a `.admin-settings-row` sin `flex-shrink: 0` en los badges.
   - Consecuencia directa: etiquetas como «Activo» (`21×80 px` en `360 px`; `28×50 px` en `1440 px`) y «Aplicada» (`30×65 px` en `360 px`) se comprimían y partían verticalmente letra por letra.
3. **Colisión de clase `.admin-search` con el espacio de organizadores (`studio/src/beta.css:302` y `beta2.css:67`)**:
   - `beta.css` ocultaba `.admin-search` con `display: none` por debajo de `700 px`, dejando sin buscador a las vistas administrativas en móvil.
4. **Capas históricas contradictorias en `admin-plus.css` y tablas forzadas en pantallas angostas**:
   - Tres capas de estilos superpuestas producían inconsistencia visual, falta de jerarquía y columnas comprimidas con `font-size: 0` en móvil en lugar de una transformación responsive real.

---

## 2. Requisitos Funcionales y Visuales Implementados

### 2.1. Resumen global (Centro de operaciones)
- Cuadrícula KPI 3×2 en escritorio (`2×3` en móvil) con 6 indicadores reales reportados por API Core: **Organizaciones** (total/activas/suspendidas), **Compradores** (registrados/verificados), **Eventos publicados**, **Organizadores**, **Operadores** e **Invitaciones**.
- Franja **Salud operativa** con 4 indicadores derivados reales y accionables (sin métricas inventadas): *Organizaciones suspendidas*, *Operadores sin asignaciones*, *Cambio de clave pendiente* y *Cuentas suspendidas*.
- Bloque **Operaciones rápidas** con jerarquía Carbon/Lime (`Crear cuenta directa`, `Nueva organización`, `Emitir invitación`).
- **Actividad administrativa reciente** rediseñada como feed semántico (`.admin-feed-list`) con ícono por categoría, título acotado a 2 líneas con `title` completo, recurso afectado y fecha compacta + categoría sin superposición.
- **Eventos recientes** rediseñada como lista estructurada (`.admin-event-list`) con título acotado, organización y `AdminStatusBadge` fijo a la derecha que jamás es invadido por el título.

### 2.2. Registro de auditoría y Exportación CSV
- Tabla estructurada con `<colgroup>` explícito, anulación de `td { white-space: nowrap }`, control de desbordamiento (`overflow-wrap: anywhere` + clamp a 2 líneas + `title`), columna de fecha dimensionada (`184 px`) y transformación a tarjetas con `data-label` mediante `@container (max-width: 740px)`.
- **Exportación CSV** del conjunto filtrado actual (`buildAuditCsv` en `admin-helpers.ts`):
  - Codificación UTF-8 con BOM (`\uFEFF`) compatible con Excel en español.
  - Escapado RFC 4180 y neutralización contra inyección de fórmulas CSV (prefijos `=`, `+`, `-`, `@`, `\t`, `\r`).
  - Sin exposición de secretos ni tokens.

### 2.3. Configuración de plataforma y Estado real de integraciones
- En `backend/src/modules/catalog/infrastructure/studio-http.ts`, `GET /api/v1/studio/admin/overview` (protegido por sesión y rol `Administrador Plus`) incluye `integrations`, evaluando únicamente indicadores booleanos/categoriales de tiempo de ejecución (`database`, `cache`, `mail`, `payments`, `intelligence`, `policies`) sin exponer claves, URLs, correos ni secretos.
- Panel **Configuración** reorganizado en 3 tarjetas balanceadas: *Sesión de Administrador Plus*, *Configuración de plataforma* y *Estado real de integraciones*, con badges `white-space: nowrap; flex-shrink: 0` que nunca se deforman.

### 2.4. Componentes compartidos y Arquitectura CSS
- `studio/src/components/admin/AdminStatusBadge.tsx`: badges estandarizados con tonos `active`, `suspended`, `warn`, `info` y `neutral`.
- `studio/src/components/admin/AdminFilterBar.tsx`: barra unificada de búsqueda, filtros y limpieza rápida.
- `studio/src/components/admin/AdminTable.tsx`: región accesible con `container-type: inline-size`, estado vacío (`AdminEmptyState`) y paginación (`AdminPagination`).
- `studio/src/components/AdminDetail.tsx`: ficha modal accesible (`<dialog>`) refinada para nombres, correos e identificadores extensos.
- `studio/src/pages/admin-plus.css`: hoja unificada Carbon/Lime sin bloques contradictorios, con aislamiento estructural frente a `styles.css` y `beta.css`.

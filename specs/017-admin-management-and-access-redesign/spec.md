# Especificación 017 — Gestión Administrativa Completa y Rediseño Operativo de AFORO Access

- **Fecha**: 2026-12-03
- **Rama de trabajo**: `dev` (sin modificar `main` `34f5e83`)
- **Estado**: Implementado, verificado y desplegado (`API Core v1.0.6`, `AFORO Studio`, `AFORO Access`)
- **Arquitectura**: Monolito Modular + Arquitectura Hexagonal (ADR-001, ADR-002, ADR-003). Sin microservicios ni cascadas destructivas.

---

## 1. Alcance Funcional

1. **Gestión integral de operadores Access (Administrador Plus)**:
   - Menú contextual de acciones por cuenta y organización (`<details class="admin-action-menu">`), reemplazando botones apilados.
   - Tabla de **Cuentas Access** con columnas de Organización, Asignaciones (eventos y puertas), Estado operativo (`Activo con asignaciones`, `Activo sin asignaciones`, `Suspendida`) y Estado de verificación (`Correo verificado`, `Activada adm.`, `Identificador académico sin buzón` para `.example`, `Sin verificar`).
   - Modal de gestión de asignaciones para consultar asignaciones activas, revocar asignaciones individuales y asignar `(organización, evento, sector, puerta)` mediante endpoints auditados exclusivos de Administrador Plus (`/api/v1/studio/admin/assignments/create` y `/revoke`) sin otorgar permisos de escaneo al administrador.

2. **Rediseño operativo de AFORO Access**:
   - **Estado vacío (0 asignaciones)**: oculta selectores vacíos y escáner QR; presenta saludo personalizado, estado de conexión con API Core, contadores `0 eventos · 0 puertas`, botón operativo **Actualizar asignaciones**, instrucciones claras y accesos directos a **Mi perfil** y **Cerrar sesión**.
   - **Estado activo**: tarjetas interactivas de eventos asignados (título, fecha, recinto, cantidad de puertas), selector de puerta/sector, escáner QR + ingreso manual, asistencia real, historial de admisiones y sincronización automática al recuperar foco (`focus` / `visibilitychange`).
   - Preservación íntegra del rechazo de QRs inválidos o ajenos y de la redención atómica de uso único en PostgreSQL.

3. **Ciclo de vida y eliminación segura de eventos**:
   - Migración `015-lifecycle-and-admin-management.sql`: agrega `lifecycle_status` (`active | archived | cancelled`), `archived_at` y `cancelled_at` en `catalog_studio_events`.
   - Endpoint `POST /api/v1/studio/events/lifecycle` con acciones `archive`, `restore`, `cancel` y `delete`.
   - Integrado en la pestaña **Configuración** del detalle de evento en AFORO Studio.
   - El catálogo público (`published()`) excluye eventos `archived` y `cancelled`.
   - `delete` solo se permite cuando el evento carece de reservas, boletos o asignaciones de puerta; en caso contrario responde `409 EVENT_HAS_HISTORY` sin eliminar registros históricos.

4. **Eliminación segura de organizaciones**:
   - Endpoints `POST /api/v1/studio/admin/organizations/impact` y `POST /api/v1/studio/admin/organizations/delete`.
   - El análisis de impacto contabiliza eventos, miembros, invitaciones, asignaciones y boletos (`canDelete`). Si existen dependencias históricas, bloquea el borrado con `409 ORGANIZATION_HAS_DEPENDENCIES` y sugiere suspender la organización.

5. **Edición y eliminación lógica segura de cuentas**:
   - Migración `015`: agrega `deleted_at` en `identity_users`.
   - Endpoints `POST /api/v1/studio/admin/accounts/update` (restablece `verified_at` si cambia el correo) y `POST /api/v1/studio/admin/accounts/delete`.
   - La baja lógica registra `deleted_at = now()`, invalida `password_hash = '!deleted'`, revoca sesiones activas, desafíos pendientes, membresías y asignaciones de puerta, conservando órdenes, boletos, admisiones y auditoría.
   - Protege la última cuenta Administrador Plus y el último propietario activo de una organización.

6. **Correos académicos `.example` y contraseña provisional**:
   - `accounts.ts` omite el envío por Resend para dominios `.example` / `@aforo.example` y la interfaz los diferencia visualmente como identificadores académicos sin buzón.
   - Acción renombrada a **Generar contraseña provisional** (vigencia 24 h, visualización única en modal con botón de copiado, revocación inmediata de sesiones, cambio obligatorio en el próximo inicio de sesión y registro en auditoría sin almacenar la clave).
   - Se incorporaron avisos de recuperación para cuentas administradas en las pantallas «Olvidé mi contraseña» de AFORO Studio y AFORO Access.

---

## 2. Evidencias Visuales

Capturadas con Chrome Headless (CDP) sobre los artefactos compilados de producción (`vercel-stage-019`) con datos sintéticos sin PII:

- [admin-access-desktop.png](evidencias/admin-access-desktop.png) (1440×900)
- [admin-access-tablet.png](evidencias/admin-access-tablet.png) (834×1112)
- [admin-access-mobile.png](evidencias/admin-access-mobile.png) (390×844)
- [access-empty-desktop.png](evidencias/access-empty-desktop.png) (1440×900)
- [access-empty-tablet.png](evidencias/access-empty-tablet.png) (834×1112)
- [access-empty-mobile.png](evidencias/access-empty-mobile.png) (390×844)
- [access-active-desktop.png](evidencias/access-active-desktop.png) (1440×900)
- [access-active-mobile.png](evidencias/access-active-mobile.png) (390×844)

## Refinamiento de asignaciones y densidad operativa

El Administrador Plus recibe confirmación de una asignación solo después de la aceptación de API Core y ve de inmediato el puesto y sus contadores. Un doble envío no crea registros adicionales. Studio mantiene la columna Acciones accesible y el desbordamiento de tablas dentro de su contenedor. Access comunica el resultado del escaneo mediante texto e iconos, además del color, y conserva la validación transaccional en línea.

## Directorio compacto y fichas administrativas

Las tablas muestran datos operativos esenciales y abren fichas de cuenta, organización o auditoría para consultar el detalle. Las fichas reutilizan los permisos, casos de uso y confirmaciones existentes. Los identificadores de auditoría proceden del registro disponible. La API actual no proporciona valores anteriores y posteriores. Configuración distingue las acciones de perfil y sesión de la información consultiva de plataforma.

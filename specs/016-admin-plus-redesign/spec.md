# Especificación 016 · Rediseño profesional de Administrador Plus y pulido visual de AFORO Studio

- **Fecha**: 2026-12-03
- **Rama**: `dev` (conservando `main` estable en `34f5e83` sin modificaciones)
- **Estado**: Implementado, probado y desplegado exclusivamente en AFORO Studio (Vercel).

## 1. Problema resuelto

La versión inicial de Administrador Plus reutilizaba el contenedor de dos columnas `.studio-entry`, generando una columna lateral desproporcionada, listas HTML sin formato, formularios apilados verticalmente y ausencia de navegación administrativa.

## 2. Solución implementada (solo frontend Studio, sin modificar backend ni BD)

1. **Layout administrativo independiente (`admin-shell` en `studio/src/pages/admin-plus.css`)**:
   - Sidebar persistente y colapsable en escritorio (`260px` → `76px`) y drawer deslizable en tablet/móvil (`≤ 1024px`).
   - Topbar fija con breadcrumb, pill de rol `Administrador Plus`, botón de actualización y `AccountMenu` unificado (tanto en topbar como en el pie del sidebar).
   - Paleta oficial AFORO (`Carbon #101114`, `Coral #FF5538`, `Lime #D8F36A`, `Cream #F4F0E8`), tipografías `Barlow Condensed`, `Manrope`, `Inter` e iconografía `lucide-react`.
2. **Navegación en 8 módulos administrativos**:
   - **Resumen global**: 6 indicadores reales (organizaciones activas, suspendidas, organizadores, operadores, eventos publicados, invitaciones pendientes), 3 accesos rápidos (crear cuenta directa, nueva organización, emitir invitación), actividad administrativa reciente legible y eventos recientes.
   - **Organizaciones**: tabla con búsqueda por nombre o propietario, filtro por estado, conteo de eventos, propietarios resueltos por nombre, paginación y acciones reales en modales (Crear, Renombrar, Propietarios, Suspender/Reactivar).
   - **Cuentas Studio / Cuentas Access / Compradores**: segmentación dedicada con avatar/iniciales, nombre, correo, rol, estado, estado real de verificación (`Correo verificado`, `Activada adm. (sin verificar)`, `Sin verificar`), indicador `Cambio clave pendiente`, búsqueda, filtros, paginación y acciones autorizadas (`Clave temporal`, `Revocar sesiones`, `Hacer/Retirar Admin`, `Suspender/Reactivar`).
   - **Invitaciones**: emisión mediante modal y enlace privado copiable.
   - **Auditoría**: traducción de acciones técnicas (`admin-helpers.ts`) a lenguaje comprensible con categoría, actor y recurso resueltos por nombre, búsqueda, filtro por categoría y paginación.
   - **Configuración**: sesión administrativa, acceso a perfil/cambio de contraseña/cambio de cuenta/cierre de sesión y estado verificable del modo académico.
3. **Pulido general de AFORO Studio**:
   - Estilización homogénea de inputs, selects y `input[type="file"]` en `studio/src/workspace.css`.
   - Conservación íntegra de editor de recintos, gestión de eventos, integraciones de IA, equipo y configuración de organizadores.

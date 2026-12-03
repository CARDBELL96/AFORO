# 013 · Rediseño visual y UX de AFORO Studio (Equipo, Configuración y Menús de Cuenta)

**Fecha**: 2026-12-02  
**Rama**: `dev`  
**Estado**: En ejecución  
**Alineación**: [Constitution](../../.specify/memory/constitution.md) (Principios I, III, IV y V), [009-studio-integration](../009-studio-integration/spec.md), [012-azure-vercel-cloud](../012-azure-vercel-cloud/ops.md).

## 1. Problema observado en producción

Al auditar `https://aforo-studio.vercel.app` con sesión autenticada de organizador:
1. **Equipo**: La vista dentro del shell de Studio muestra únicamente un título y un botón (`Asignar operadores`) que expulsa al usuario hacia la pantalla de entrada (`CoreWorkspace`), donde la gestión de miembros aparece como una lista HTML básica sin jerarquía visual ni métricas.
2. **Configuración**: Presenta un formulario lineal genérico con `<input type="file">` y `<input type="checkbox">` sin estilo, sin navegación interna ni tarjeta de identidad visual/previsualización del logotipo.
3. **Menús de cuenta (superior e inferior)**:
   - En la barra superior derecha aparece un avatar estático con iniciales fijas de demostración sin menú funcional.
   - En la barra lateral inferior `<details class="studio-account-menu">` despliega botones apilados con estilos crudos y agrupa «Cambiar cuenta o cerrar sesión» en un solo botón.
4. **Controles HTML genéricos y coherencia**: Selectores, inputs, formularios embebidos en el detalle de evento y paneles de operaciones conectadas emplean estilos inconsistentes con la paleta y tipografía oficial de AFORO Studio (`Inter`, `Manrope`, `--bg`, `--surface`, `--line`, `--coral`, `--lime`).

## 2. Requisitos funcionales y de experiencia

- **UX-01 (Equipo integrado en Studio)**: Rediseñar **Equipo** como un panel profesional dentro del shell de Studio reutilizando `/api/v1/studio/team`, `/api/v1/studio/team/status` y `/api/v1/studio/assignments`. Incluir barra de métricas reales (total, activos, suspendidos/revocados, eventos publicables), búsqueda, filtro por estado, tabla/tarjetas responsivas con estados claros, confirmación accesible mediante `<dialog>` para revocación definitiva y panel lateral/inferior de asignación de operadores a puerta y sector.
- **UX-02 (Configuración con navegación interna e identidad visual)**: Rediseñar **Configuración** con navegación interna por pestañas (`Organización`, `Identidad visual`, `Cuenta y entorno`), previsualización en vivo del logotipo (con monograma de respaldo, carga estilizada de JPG/PNG/WebP hasta 2 MiB y acción explícita para retirar logotipo) e información real de la organización (`/api/v1/studio/settings`, `/api/v1/studio/media`, `/api/v1/studio/media/read`).
- **UX-03 (Menús desplegables de cuenta superior e inferior)**: Reemplazar el avatar estático superior y el `<details>` inferior por un componente accesible compartido (`AccountMenu`) con posicionamiento consciente del viewport, cierre ligero por clic exterior / `Escape`, navegación por teclado y datos reales de la cuenta autenticada (nombre, correo, avatar/iniciales).
- **UX-04 (Separación visual de Cambiar cuenta y Cerrar sesión)**: Separar claramente **Cambiar cuenta** (acción secundaria neutra) y **Cerrar sesión** (acción destructiva de sesión con separador y acento coral/peligro) tanto en ambos menús desplegables como en la pantalla de organizaciones.
- **UX-05 (Controles y consistencia responsiva)**: Corregir botones, inputs, selectores, inputs de archivo, casillas y la barra de contexto conectado para adherirse 100 % al sistema de diseño original de AFORO Studio en escritorio, tablet y móvil.
- **UX-06 (Honestidad técnica — Principio IV)**: No simular funciones inexistentes. Documentar explícitamente qué capacidades futuras requieren ampliación del backend sin implementarlas todavía.

## 3. Capacidades que requieren ampliación futura del backend (fuera de alcance)

1. **Invitación por correo a usuarios aún no registrados** (actualmente `/studio/assignments` exige cuenta AFORO verificada existente).
2. **Listado y revocación individual de asignaciones de puerta por colaborador desde Equipo** (actualmente `/studio/team` devuelve membresías; las puertas se consultan por evento vía `/studio/operations`).
3. **Cambio de rol (`ORGANIZER` ↔ `GATE_OPERATOR`) y roles granulares** (Analista, Consulta) con bitácora de auditoría por miembro.
4. **Campos comerciales extendidos de organización** (ciudad, país, RUC, nombre comercial público, preferencias de notificaciones y credenciales de pasarelas de pago por organización).

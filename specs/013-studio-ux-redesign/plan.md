# Plan técnico · 013 Rediseño visual y UX de AFORO Studio

## 1. Enfoque arquitectónico (Constitution Check)

- **Monolito modular y hexagonal (Principio I)**: No se modifica la arquitectura backend ni se crean servicios nuevos. Todos los cambios residen en el cliente `studio/` consumiendo exclusivamente los endpoints reales existentes de `API Core`.
- **Coherencia visual y proporción nativa (Principio III)**: Reutilización estricta de tokens y clases de `studio/src/styles.css`, `beta.css` y `beta2.css` (`Inter`, `Manrope`, `--bg`, `--surface`, `--line`, `--muted`, `--coral`, `--lime`, `.page-heading`, `.ops-metrics`, `.ops-toolbar`, `.ops-switch`, `.beta-panel`, `.ops-pill`, `.table-wrap`, `.primary`, `.secondary`).
- **Honestidad técnica (Principio IV)**: Cero funciones simuladas; cada control invoca endpoints reales verificados y se documentan las capacidades que requerirían nuevos contratos de backend.

## 2. Componentes a crear / actualizar

1. `studio/src/components/AccountMenu.tsx` (nuevo): Menú desplegable accesible para barra superior y barra lateral inferior usando Popover API (`popover="auto"`) + `focusgroup="menu nomemory"` con fallback de teclado y posicionamiento viewport-aware, separando visualmente `Cambiar cuenta` y `Cerrar sesión`.
2. `studio/src/pages/TeamManagement.tsx` (nuevo): Panel completo de **Equipo** integrado dentro del shell de Studio (`section === "Equipo"`), con métricas reales, búsqueda/filtro, lista/tabla de miembros, diálogo `<dialog>` de confirmación para revocación y formulario de asignación de operador a puerta y sector.
3. `studio/src/pages/OrganizationSettings.tsx` (rediseño): Navegación interna (`Organización`, `Identidad visual`, `Cuenta y entorno`), tarjeta de identidad y previsualización en vivo del logotipo, selector de archivo estilizado y sincronización del nombre de la organización en la barra lateral (`onOrganization`).
4. `studio/src/App.tsx` y `studio/src/CoreWorkspace.tsx`: Integración de `TeamManagement`, `AccountMenu` superior e inferior con perfil real (`name`, `email`, `avatar`), separación de `Cambiar cuenta` y `Cerrar sesión`, y limpieza estilística de la barra conectada y formularios inline.
5. `studio/src/pages/connected-operations.css` y `studio/src/workspace.css`: Eliminación de estilos HTML genéricos en inputs, selects, checkboxes, file inputs y botones; diseño responsivo probado en escritorio (1440px), tablet (834px) y móvil (390px).
6. `studio/tests/studio-ux.test.mjs` (nuevo): Pruebas automatizadas verificando los helpers de formato/estado/iniciales y contratos de UI sin dependencias DOM pesadas.

## 3. Verificación y despliegue

1. `npm --prefix studio run test` y `npm --prefix studio run build`.
2. `npm run check` en la raíz para garantizar cero regresiones.
3. Empaquetado prebuilt con `Stage-AforoVercel.ps1` y publicación exclusiva de `studio` con `Publish-AforoVercel.ps1 -Clients @('studio') -Publish`.
4. Validación en navegador autenticado sobre `https://aforo-studio.vercel.app` con capturas comparativas **antes** y **después** en escritorio, tablet y móvil.

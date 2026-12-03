# Tareas · 013 Rediseño visual y UX de AFORO Studio

- [x] T001 Capturar evidencias del estado inicial («antes») en navegador autenticado sobre producción (`aforo-studio.vercel.app`) en `specs/013-studio-ux-redesign/evidencias/antes/`.
- [x] T002 Implementar `AccountMenu` accesible (`studio/src/components/AccountMenu.tsx`) para barra superior y barra lateral inferior, separando visualmente «Cambiar cuenta» y «Cerrar sesión».
- [x] T003 Rediseñar **Equipo** (`studio/src/pages/TeamManagement.tsx`) integrado en el shell de Studio usando `/studio/team`, `/studio/team/status` y `/studio/assignments` con diálogo `<dialog>` de confirmación.
- [x] T004 Rediseñar **Configuración** (`studio/src/pages/OrganizationSettings.tsx`) con navegación interna (`Organización`, `Identidad visual`, `Cuenta y entorno`), previsualización en vivo del logotipo e información organizacional.
- [x] T005 Corregir estilos HTML genéricos en `App.tsx`, `CoreWorkspace.tsx`, `connected-operations.css` y `workspace.css` con consistencia escritorio/tablet/móvil.
- [x] T006 Ejecutar pruebas automatizadas (`npm --prefix studio run test`: 33/33, `npm --prefix studio run build`: OK, `npm run check`: 75/75).
- [x] T007 Desplegar únicamente `aforo-studio` en Vercel (`dpl_GxucfuddUVRAiog4BegfS4nkgFkN`, bundle `index-CfBU0xNe.js`, `READY`) y verificar en navegador autenticado con capturas «después» en `specs/013-studio-ux-redesign/evidencias/despues/`.
- [x] T008 Registrar evidencias, IDs de despliegue y balance documental en Spec Kit (`013` y `012`).

El panel Equipo incorpora el listado y la revocación de puestos por evento, puerta y sector. Se conserva la composición de Studio y se reutiliza su flujo de asignación. Trazabilidad funcional en la fase 009.

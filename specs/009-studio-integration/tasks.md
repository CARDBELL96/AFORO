# Tareas 009

- [x] T001 Registrar requisitos, aclaraciones, plan y trazabilidad inicial.
- [x] T002 Incorporar RC1 y preservar su suite de 29 pruebas.
- [x] T003 Integrar Identity, recintos, borradores, publicación e inventario del corte conectado.
- [x] T004 Conectar Studio, Web y reportes de venta/asistencia.
- [x] T005 Integrar el adaptador Gemini, multimedia y geografía manual.
- [x] T006 Validar flujo conectado, aislamiento y regresiones con PostgreSQL y navegador.
- [ ] T007 Verificar Gemini y Maps con credenciales autorizadas y ampliar la gestión de roles, edición tras publicación y paginación de reportes.


## Evolución de Studio y Access (2026-12-02)

- [x] Implementar las pantallas de autenticación contra los contratos existentes.
- [x] Incorporar el formulario de asignación con eventos publicados de la organización.
- [ ] Completar listado y gestión de colaboradores, supervisores y administración restringida.
- [ ] Validar aislamiento y despliegue.

## Cierre funcional

- [ ] Reemplazar la vista genérica por datos operativos diferenciados del workspace.
- [ ] Completar contratos de boletos, audiencia, perfil y administración.
- [ ] Verificar perfiles, permisos, recorrido E2E y despliegue.

## Identidad y operación de equipos

Equipo ya consume las operaciones de listado y suspensión. Quedan pendientes invitaciones, revocación definitiva, roles adicionales, edición de configuración y exportaciones con detalle.

Revocación histórica y búsqueda implementadas en Equipo. Quedan pendientes invitaciones, activación y modelo de propietario, administración y supervisión.

## Operación y publicación

- [x] Verificar las vistas de Entradas, Audiencia, Accesos y Configuración con datos de PostgreSQL.
- [ ] Completar invitaciones, ampliación de roles, preferencias, seguridad y estado de integraciones.
- [ ] Verificar respaldo, restauración, migración, publicación y reversión de producción.

- [x] Verificar consulta, revocación por puesto y bloqueo en Access mediante integración REST.
- [ ] Validar invitación, activación, roles y último propietario antes de promover esta revisión.

Integración de la migración 009 y revocación individual: 37 pruebas API Core aprobadas (0 omitidas), 75 Web y compilación de Studio.

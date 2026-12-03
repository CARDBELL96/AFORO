# Tareas

- [x] T001 Auditar dependencias de Identity y fijar criterios I01–I05.
- [x] T002 Añadir pantallas y contexto de usuario en Web.
- [x] T003 Crear persistencia y casos de uso de Identity.
- [x] T004 Enlazar transporte, roles, mail y contrato.
- [x] T005 Validar y documentar resultados locales y limitaciones.

La comprobación de entrega real y del entorno publicado permanece como paso de conexión en la [guía](quickstart.md).

## Refinamiento

- [x] T006 Reproducir el desajuste entre proxy y proceso compilado y corregir el arranque de Identity.
- [x] T007 Reutilizar la composición editorial y comprobar estados, accesibilidad y tamaño de pantalla.
- [x] T008 Verificar el flujo completo, conservar evidencias anteriores y añadir las del refinamiento.

## Continuidad contextual

- [x] T009 Integrar cotización de solo lectura y validación del precio esperado en Reservations, con OpenAPI y pruebas.
- [x] T010 Reutilizar formularios de Identity en diálogo contextual accesible e integrar el menú de cuenta.
- [x] T011 Reanudar acciones de taquilla, carrito y Wallet tras verificar sesión; conservar selección, aplicar cotización y proteger reintentos.
- [x] T012 Ejecutar las suites y el recorrido conectado, y adjuntar capturas y resultados verificables.

Evidencia de cierre. [Informe de continuidad](continuity/report.md) y [recorrido automatizado](continuity/evidence/browser.json).

## Perfil persistente

- [x] Implementar edición de nombre y teléfono, cambio de contraseña y formularios en Studio y Access.
- [ ] Ejecutar la regresión de identidad con PostgreSQL y verificar la migración sobre una copia.
- [ ] Validar perfiles en navegador, fotografía y ajustes adicionales.

Validación local: API Core compiló y Jest aprobó 22 pruebas, con 15 omitidas. No había PostgreSQL local escuchando en 5432. Access aprobó 4 pruebas y compiló; Studio compiló; Web aprobó 75 pruebas y compiló. Sin validación de la migración en base real, capturas autenticadas ni despliegue.

## Identidad y operación de equipos

Fotografía y controles de edición incorporados en Studio y Access. La regresión verifica el atributo persistido, retiro y rechazo de URL externa. El menú de avatar global queda pendiente.

Validación posterior con PostgreSQL y Redis locales: 37 pruebas Jest aprobadas, ninguna omitida. La edición persiste tras recargar en Chrome. Las pruebas verifican la fotografía, el retiro y el rechazo de URL externa.

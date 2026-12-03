# Plan 009

Constitution Check: se preservan los seis módulos y la base compartida, con sesiones de 008 y transacciones de 006. Identity es titular de organizaciones y membresías; Catalog de recinto, borrador y publicación; Reservations de cupo. DDL aditivo con el ejecutor 007.

## Aclaraciones

La primera publicación usa precios y capacidad fijos; editar una oferta publicada requiere una transición posterior con revalidación de compromisos. No importar ejemplos del navegador. Staff deriva de membresía y asignación. Modo manual cuando falten proveedores.

## Análisis

La creación de oferta y el inventario comparten transacción. El borrador queda aislado de las tablas públicas. Los modos históricos de Web siguen disponibles. La condición de cierre incluye recorrido completo y pruebas con PostgreSQL.


## Evolución de Studio y Access (2026-12-02)

Reutilizar los contratos Identity y Studio. Mantener intactos el editor, Gemini y los datos verificados. Incorporar operaciones privilegiadas solo cuando su control de acceso y su auditoría tengan pruebas.

## Vistas operativas conectadas

Reutilizar el workspace y sus métricas de inventario y asistencia. Mantener los módulos originales y evitar el ingreso de información simulada al espacio conectado. Identificar organizaciones por UUID, dado que el nombre puede repetirse.

## Identidad y operación de equipos

La migración 005 conserva las asignaciones y añade estado de suspensión y auditoría. Identity actualiza estado y registra al actor en una misma sentencia. Access verifica la membresía vigente antes de devolver historial o validar entradas.

### Revocación de operadores

La migración 007 agrega revoked_at y la marca de auditoría. El adaptador aplica estado y auditoría en una misma sentencia y conserva las filas de asignación.

## Proyecciones operativas

API Core compone proyecciones propias de Tickets, Reservations y Access. La vista no entrega tokens QR ni datos nominales de compradores. La migración aditiva 008 registra correo de contacto y referencia de logotipo en Identity. El logotipo se valida con el contrato existente de medios de Studio. Web y Access no requieren cambios para estos contratos.

La migración aditiva 009 agrega fecha y actor de revocación. Access verifica el puesto dentro de la transacción de admisión para serializar el escaneo con la revocación.

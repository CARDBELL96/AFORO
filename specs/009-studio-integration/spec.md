# 009 · Integración de Studio

- ST-01. Una cuenta verificada reutiliza su sesión de 008. La membresía de Identity determina el ámbito de cada operación. Una cuenta puede operar en varias organizaciones sin acceso cruzado.
- ST-02. El organizador guarda recintos y borradores privados. El diseño SVG, identidad comercial y ubicación permanecen editables; los ejemplos locales quedan fuera del catálogo publicado.
- ST-03. Publicar crea una oferta transaccional visible en Web. Precio en céntimos, aforo por sector, hasta cuatro entradas por comprador y evento, según 006. RN-04 sigue pendiente de conciliación. Mantener pago simulado.
- ST-04. Studio consulta ventas y asistencia de API Core. Diferenciar reservas, pagos, emisión y admisiones.
- ST-05. Gemini propone contenido sujeto a aprobación. Medios se vinculan a recursos propios y la geografía manual funciona sin credenciales.


## Evolución de Studio y Access (2026-12-02)

Evolucionar la entrada a Studio con registro, verificación y recuperación de Identity. Gestionar asignaciones dentro de organizaciones autorizadas. El ciclo de invitación, suspensión, supervisión y administración general exige autorización y auditoría del servidor.

## Finalización de vistas conectadas (2026-12-02)

Reemplazar la vista genérica con proyecciones diferenciadas del workspace autorizado. Entradas muestra inventario por sector, Audiencia muestra únicamente agregados disponibles, Accesos muestra admisiones registradas, y Equipo abre la asignación real. El detalle nominal, las modificaciones de perfil, preferencias y administración avanzada requieren contratos específicos y quedan sujetos a validación.

## Identidad y operación de equipos

Equipo permite consultar las membresías de la organización propia y suspender o reactivar operadores. La suspensión impide usar las asignaciones existentes. Solo el organizador de esa organización puede ejecutar estas operaciones.

### Revocación de operadores

Solo un organizador activo de la misma organización puede revocar una membresía de operador. La revocación no se revierte mediante reactivación o asignación. El historial permanece en PostgreSQL.

## Operación de eventos publicados

Entradas consulta boletos y disponibilidad reales. Audiencia muestra compradores únicos del Wallet y admisiones registradas por sector. Accesos presenta asignaciones, aforo e intentos registrados. Configuración modifica nombre, correo y logotipo de la organización. Las consultas requieren un organizador de la organización propietaria.

### Revocación individual de puestos

El organizador consulta los puestos de su organización y puede revocar uno sin modificar la membresía ni eliminar el historial. Una asignación revocada deja de autorizar historial y escaneo.

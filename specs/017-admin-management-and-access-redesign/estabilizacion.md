# Estabilización de Studio y Access

Fecha: 2026-12-03. Rama: `dev`. Se conservaron los datos existentes y se aplicaron cambios únicamente en las interfaces y el ensayo de navegador.

## Incidente de asignación

El controlador accedía a `ev.currentTarget.reset()` tras esperar la respuesta HTTP. React ya había terminado de despachar el evento y la referencia transitoria era nula. El error caía en el mismo bloque que manejaba errores de la petición, aunque el servidor ya había aceptado el puesto. Se capturó la referencia al formulario antes del primer `await`, se bloqueó el doble envío y se muestra el puesto retornado antes de recargar los datos. El alta ya contaba con unicidad para organización, persona, evento, puerta y sector en PostgreSQL.

Una consulta `BEGIN READ ONLY` en Neon encontró exactamente una coincidencia, activa, para el caso reportado. No se volvió a crear ni se revocó esa asignación. En el laboratorio, Playwright envió dos veces el formulario administrativo en el mismo turno, comprobó la confirmación, el formulario limpio, el contador actualizado y una sola asignación en la consulta del operador. El mismo recorrido verificó un QR válido y el rechazo de un segundo canje.

## Cambios y validación

- Studio: tabla de ancho controlado, columna Acciones fija, menús en la capa superior del navegador, truncado de nombres y correos con título, paneles y controles compactos. También se ajustó el ancho de los controles del organizador.
- Access: icono, título y detalle visibles para cada desenlace; puerta y sector legibles; estados de cámara, espera y pérdida de conexión más claros.
- Pruebas: Web 81, Studio 38, Access 5 y API Core 55 aprobadas, sin fallidas ni omitidas en la suite integrada. Cobertura API Core: 80,13 % de sentencias, 71,68 % de ramas, 86,12 % de funciones y 85,16 % de líneas.
- El ensayo local recorre las secciones administrativas y los estados de operador en las siete resoluciones solicitadas. Las capturas enmascaradas y el reporte Playwright se mantienen fuera de Git, en `test-results/`. La referencia anterior de Administrador Plus se conserva en `evidencias/`.
- Validación pública de Access: login HTTP 200, 55 asignaciones activas del operador de ensayo, QR externo rechazado y sin desbordamiento en las siete resoluciones. No se canjearon boletos reales.
- El acceso guardado de Administrador Plus devolvió HTTP 401. Se solicitó iniciar sesión manualmente y no se alteró la cuenta.

La verificación pública del espacio de organizadores detectó 39 px de desbordamiento en la barra superior a 768 px. Se compactaron los controles de la barra en el intervalo de tablet y se añadió una comprobación autenticada a ese ancho en el recorrido de tarjeta. Las dos compras simuladas volvieron a pasar tras el ajuste.

Después de publicar el ajuste, Studio público volvió a responder con login 200 y una organización real disponible. El espacio de trabajo se abrió con la cuenta de organizador y pasó las siete mediciones sin desbordamiento horizontal, incluyendo 768 px. Los IDs, hashes y puntos de reversión están en [operaciones 012](../012-azure-vercel-cloud/ops.md#refinamiento-de-studio-y-access-2026-12-03).

## Directorio compacto y fichas (2026-12-03)

Los directorios de organizaciones y cuentas reducen los datos por fila. El nombre abre la ficha y el botón de tres puntos conserva las operaciones habituales. Las organizaciones adicionales aparecen con un contador en el directorio y con su nombre en la ficha. Access incluye General, Asignaciones y Seguridad. Studio y Compradores incluyen General, Organizaciones y Seguridad.

Las fichas de organizaciones y auditoría muestran información de los contratos existentes. Las operaciones de edición, baja y suspensión conservan sus confirmaciones y permisos del servidor. El detalle de auditoría muestra los identificadores reales y omite diferencias históricas porque el registro actual no incluye valores anteriores y posteriores. El flujo de asignación conserva el formulario capturado antes del await y la protección frente al doble envío.

Archivos de implementación: `studio/src/components/AdminDetail.tsx`, `studio/src/pages/AdminOverview.tsx` y `studio/src/pages/admin-plus.css`. La regresión se amplió en `specs/009-studio-integration/browser-smoke.cjs`.

Validación de esta revisión: 38 pruebas de Studio y compilación aprobadas, comprobación de Web con 81 pruebas aprobadas, dos recorridos Playwright aprobados y acreditación externa de Mercado Pago omitida como antes. Se comprobaron fichas de cuenta, organización y auditoría, cierre con Escape y confirmación de la asignación sin duplicados. Las capturas de las fichas están en el reporte Playwright. El Studio publicado se abrió como organizador con login y consulta de organizaciones HTTP 200 y sin desbordamiento en los siete tamaños probados. Queda pendiente la sesión pública de Administrador Plus.

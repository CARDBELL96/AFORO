# Tareas 010

- [x] T001 Especificar alcance conectado y contrastar ADR-005/006.
- [x] T002 Preparar asignaciones, auditoría, autorización y validación de Core.
- [x] T003 Implementar sesión, cámara, entrada manual e historial.
- [x] T004 Ejecutar pruebas de concurrencia, aislamiento y recorrido manual en navegador.
- [ ] T005 Verificar cámara física con dispositivos autorizados y completar administración de asignaciones y anulaciones.

La reconciliación offline corresponde a una entrega posterior conforme al ADR-006.


## Evolución de Studio y Access (2026-12-02)

- [x] Renovar acceso, selección de puesto y navegación móvil.
- [ ] Validar sesión, cámara, historial, rechazo y conectividad.
- [ ] Capturar vistas y validar despliegue.

## Perfil persistente

Perfil de Access integra lectura y edición de nombre y teléfono, cambio de contraseña y salida de sesión. Pendiente la verificación de extremo a extremo con una base de pruebas.

Se añadió menú de cuenta desde el avatar, lectura de fotografía al iniciar sesión y retorno al inicio tras cerrar sesión. La suite local valida que un operador suspendido no pueda utilizar sus puestos.

Chrome confirmó escaneo con cámara virtual y rechazo del segundo ingreso. El escenario de cámara confirmó cierre de sesión y respuesta 401 al consultar el perfil después de salir. Falta comprobar cámara en un dispositivo físico.

## Rediseño visual

- [x] Capturar la línea base autenticada.
- [x] Rediseñar autenticación, puesto, escáner, historial y perfil.
- [x] Verificar ancho, navegación y capturas en las seis resoluciones.
- [x] Ejecutar pruebas y compilación de Access.

### Evidencia visual

Chrome capturó inicio de sesión, recuperación, escáner, historial y perfil en 1920×1080, 1440×900, 1366×768, 768×1024, 390×844 y 360×800. La línea base se generó en una copia temporal del código anterior. Se guardaron 30 capturas comparables por versión en [antes](evidence/antes/) y [después](evidence/despues/). El diseño final superó la comprobación de ancho de la página. La prueba autenticada validó una portada publicada de ensayo, lectura mediante cámara virtual, validación manual del intento duplicado y revocación de sesión al salir. La cámara física y el envío de correos quedaron fuera de la prueba visual.

La portada corresponde a la referencia entregada por el catálogo. Si el evento carece de portada en el catálogo, se muestra su información disponible. El indicador de API Core refleja la última respuesta observada. npm run check:access aprobó cuatro pruebas, tipos y compilación.

# AFORO Studio 1.0 RC1

## Cierre del laboratorio

La revisión de una propuesta incluye aceptación completa, grupos, selección parcial y confirmación. Los 15 campos se conservan en su representación de dominio. En la Beta 3.2, los campos omitidos quedaban con su valor anterior o vacíos si nunca se habían definido. La aceptación completa permite trasladar la propuesta entera, mientras que la parcial conserva esa semántica.

El estudio visual organiza color, tipografía y composición, recursos y dirección creativa. Los colores tienen muestras y edición hexadecimal. La paleta de Gemini registra los colores aceptados para restaurarlos después de modificar el evento. La vista comercial prioriza nombre, eslogan y descripción breve, y despliega los textos extensos bajo demanda. La portada y el banner sin archivo propio de un evento nuevo usan composición SVG y la misma paleta. Las fotos originales DEMO y los recursos cargados se siguen mostrando en su contexto.

El asistente conserva las seis etapas. Antes de generar o completar nombre y descripción, las acciones de avance en modo inteligente están deshabilitadas. El borrador sin fecha conserva el campo vacío. Ubicación, categoría y aforo referencial explícitos se reutilizan cuando haya espacio para completarlos. El recinto conserva compromisos y se edita por separado. Guardar progreso persiste el asistente, guardar evento incorpora el registro al catálogo y continuar navega entre etapas.

## Revisión de módulos

Revisión de código y regresión automatizada, con alcance distinto de un recorrido visual.

| Módulo | Resultado |
|---|---|
| Dashboard y biblioteca | Fecha sin definir admitida y exclusión del periodo vacío. Portadas gráficas para eventos nuevos. |
| Centro de gestión y vista comercial | Recursos independientes, identidad aplicada y textos largos plegables. |
| Diseñador de recintos | Generación real, materialización SVG, suma de capacidades y bloqueo de compromisos verificados. |
| Ventas | Contratos, agregados DEMO y exportación cubiertos en suite. Respuesta real comprobada. |
| Entradas, Audiencia y Accesos | Conservan el libro y la presentación DEMO. La suite verifica conciliación y distinción entre inventario y asistencia. |
| Equipo y Configuración | Roles, invitaciones y ajustes siguen siendo simulación local. Pendiente recorrido interactivo. |

## Evidencia

- Gemini 2.5 Flash en 5175 respondió HTTP 200 en propuesta, regeneración, recinto y ventas. El caso ficticio devolvió «Qallariy: Awqaq Festival» y recuperó los 15 campos mediante JSON. El plano devolvió General 1800, Preferencial 800 y VIP 400 y pasó la materialización. El origen ajeno obtuvo HTTP 403. Los importes son referenciales y los datos de ventas son DEMO.
- La suite pasó 26 de 26 pruebas. Incluye transferencia completa, parcial, paleta, compatibilidad de borradores, rechazo de datos inválidos y protección de compromisos. TypeScript estricto y build completados.
- El acceso por navegador integrado estuvo indisponible. Opera se detectó, pero la automatización devolvió una continuación inválida o vencida al seleccionar la ventana. No hay capturas RC1 ni verificación interactiva de IndexedDB, recarga, consola, red o las cinco resoluciones solicitadas. Las capturas del historial corresponden a versiones anteriores.

## Archivos y veredicto

Cambios en src/eventProposal.ts, src/models.ts, src/demo.ts, src/data.ts, src/media.tsx, src/beta32.css y las páginas Builder, EventIntelligence, EventIdentity, Dashboard, VenueDesigner y VenueIntelligence. Pruebas en tests/beta3.test.mjs y tests/smoke-gemini.mjs. Documentación actualizada en README, BETA, AI-SETUP, AI-ARCHITECTURE y este registro, con [preparación para integración](INTEGRATION-READINESS.md).

RC1 puede pasar a revisión de integración. La aceptación visual en navegador y la arquitectura de producción por organización quedan como condiciones antes de integrarlo al proyecto principal.

## Ampliación RC1 · Gestión de recintos

Biblioteca local, ficha geográfica explícita, indicaciones en la vista comercial, reutilización segura de geometría y contexto logístico para Gemini. Google Maps queda opcional y requiere credenciales propias autorizadas. Consulta [configuración y validación](VENUE-GEOGRAPHY.md).

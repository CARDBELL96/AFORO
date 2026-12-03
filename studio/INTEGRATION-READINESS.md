# Preparación para integración

RC1 es un candidato para revisión técnica de integración. La aplicación usa React y TypeScript, un asistente con persistencia local, un libro contable DEMO y un proveedor Gemini detrás de contratos versionados. LocalStorage guarda eventos y borradores. IndexedDB guarda las imágenes. Las nuevas propiedades propuestasPalette, category y venueNotes son opcionales y retrocompatibles. La IA devuelve propuestas y el usuario confirma su incorporación.

## Antes de integrar

1. Extraer server/aiController.ts, server/aiService.ts y la configuración del middleware de Vite hacia un proceso HTTP independiente. Mantener el adaptador Gemini y la validación. Usar configuración y secretos de servidor, registros sanitizados, cancelación, cuotas y observabilidad.
2. Autenticar cada petición y autorizar por organización, evento y operación. Derivar la organización de la sesión verificada. Los roles DEMO, la protección de origen y los límites actuales del proceso no sustituyen autorización por organización. Añadir aislamiento, auditoría y límites por organización.
3. Acordar contratos con el equipo de AFORO para eventos, medios y persistencia. Inventario, reservas y ventas requieren una autoridad transaccional única y control de concurrencia. Revalidar al aplicar cambios y migrar datos explícitamente. No se fijaron contratos del proyecto principal.
4. Sustituir el almacenamiento local por servicios acordados, incluida gestión de versiones, recuperación, retención y migración de imágenes. Identificar datos ficticios y excluirlos de la migración de producción.
5. Cerrar la aceptación en navegador, incluyendo accesibilidad, recarga con almacenamiento real, cinco tamaños y regresiones de operaciones.

Variables y puesta en marcha en [AI-SETUP.md](AI-SETUP.md). Arquitectura en [AI-ARCHITECTURE.md](AI-ARCHITECTURE.md). Riesgos y pruebas en [RELEASE-1.0-RC1.md](RELEASE-1.0-RC1.md).

## Recintos y datos geográficos

La biblioteca usa aforo-venues-v1 en localStorage e IndexedDB para fotos. Los eventos guardan un vínculo venueId y una copia de la ficha confirmada. Los planos reutilizables separan geometría y sectores comerciales. Antes de integrar, acordar identidad, versionado, sincronización, asociación por organización y permisos de edición de recintos. Revalidar compromisos en el servidor al sustituir un plano. Si se habilita Google Maps, mantener catálogo propio y contenido consultado en circuitos separados y revisar las condiciones de atribución y almacenamiento. Guía y pendientes en [VENUE-GEOGRAPHY.md](VENUE-GEOGRAPHY.md).

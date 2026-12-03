# Plan 010

Constitution Check: Access es un cliente especializado y consume el módulo Access existente. Tickets conserva validación Ed25519. PostgreSQL conserva la unicidad de admisión.

## Aclaraciones y análisis

Usar el nombre Access del C2. El primer corte funciona conectado. La cámara no determina la admisión. La interfaz utiliza la misma sesión de 008, y el servidor verifica asignación antes de procesar un intento. Nueva interfaz operativa compatible con el endpoint académico de 006.

Dependencias: migración y membresías de 009, eventos publicados y caso de uso de Tickets. Validar dos solicitudes simultáneas, reintento, separación de ámbitos y respuesta en pérdida de red.


## Evolución de Studio y Access (2026-12-02)

Consumir únicamente asignaciones, historial, escaneo y perfil verificados de API Core. Conservar la sesión de escaneo idempotente y el fallback de lectura QR.

## Composición y validación UX/UI

Organizar el puesto con una columna de contexto y otra de trabajo en escritorio. En móvil, apilar el contexto, el visor y la actividad, con navegación inferior. Usar los contratos existentes de catálogo, asignaciones, perfil e historial. No variar ninguna decisión de admisión ni el mecanismo de reintento.

# Evidencia de activación y validación

El binario local Codex CLI 0.173.0-alpha.4.1 respondió a la solicitud `skills/list` del app-server, con cwd del repositorio y forceReload. Los siete nombres devolvieron estatus habilitado.

- aforo-iterative-execution
- aforo-quality-gates
- aforo-testing-engineering
- aforo-performance-engineering
- aforo-architecture-guardian
- aforo-spec-traceability
- aforo-visual-validation

Se comprobó descubrimiento, no selección automática en una conversación ya abierta. Antigravity cuenta con archivos locales de cliente, pero no se comprobó catálogo en esta sesión. La alternativa compatible es la carga explícita de la skill desde AGENTS.md y MULTIAGENT_MODEL.md.

La prueba automatizada cubre estados persistentes, validación fallida, reintento, salida prematura, detección de repetición, rutas fuera de la fase y el control de revisión humana. Los perfiles declaran compuertas no aplicables. Se agregó la suite del checkpoint al workflow existente, sin ejecutar CI remoto.

Revisión defensiva. El ejecutor admite únicamente comandos fijos, valida ruta y esquema del entorno local de integración, aplica tiempo máximo y redacta los formatos de credencial contemplados en el log. Las atestaciones manuales requieren revisión humana de contenido. La herramienta no verifica firmas de artefactos ni autoriza redefinir la fase.
La regresión posterior añade un quinto caso que fuerza una interrupción tras persistir inFlight, reabre el checkpoint y comprueba que el intento siguiente conserva un identificador distinto. Las cinco pruebas pasan. Ver evidence/checkpoint-regression.txt.

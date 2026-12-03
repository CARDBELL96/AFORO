# Matriz de cumplimiento y correcciones

| Requisito | Estado inicial y aplicabilidad | Implementación y archivos | Evidencia y límite |
|---|---|---|---|
| Arquitectura | 001–010 y ADR vigentes | Spec 011. React/Vite y límites de Core se conservan | Regresiones históricas y flujo conectado. |
| Legal | Avisos dispersos; titular por confirmar | data/legal.ts, Legal.tsx, router y Footer | Siete rutas en Chrome. Revisión jurídica y canal oficial pendientes. |
| SEO | Cabecera común | seo.ts, vite.config.ts y _headers | check:metadata. Demo y privadas fuera del índice. Sin Event/Organization verificable. |
| UX | Tres experiencias diferenciadas | Iconos coherentes, rutas legales y estados Access | Capturas. Sin recorrido exhaustivo de cada botón. |
| Accesibilidad | Incidencias en Lighthouse | readiness.css y etiquetas en Chrome, Brand, VenueStageMap y Access | Cinco resoluciones y Lighthouse. Sin auditoría manual completa. |
| Rendimiento | Fuentes remotas, carga síncrona, consulta por evento | WOFF2 local, carga diferida, preload, disponibilidad en lote | Build y Lighthouse. Sin INP o métricas reales de usuarios. |
| Seguridad | CORS y roles existentes | http.ts, server.ts, cuota media y lockfiles | Jest de transporte y npm Audit. TLS y proveedor por validar. |
| Comercio | Invariantes existentes | Se conservan TTL, precio, aforo e idempotencia | Prueba conectada, doble ingreso rechazado. |
| Observabilidad | Health y métricas de caché | Log JSON con correlación. Sin rastreadores | Prueba de transporte. Alertas y retención pendientes. |
| Operación | Configuración 007 | .env.example, controles de hosting y guía | Laboratorio local. Backup y restore en proveedor pendientes. |
| Pruebas | Escenario previo de 009 | Chrome ampliado, test transporte y verificación de HTML | Evidencia local, sin cámara física ni pruebas remotas. |
| Entregables | Auditorías históricas | Informes, evidencia, matriz y spec 011 | Estado en tareas y condiciones de publicación. |

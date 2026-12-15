# 035 · AFORO Discover, Identidad Visual Unificada y Social Experience · 14 de diciembre de 2026

## 1. Objetivo

Continuar desde Spec Kit 033 (Motion Studio) y coordinar con la activación en producción de **AFORO Intelligence** (Spec Kit 034) para incorporar tres capacidades integradas al ecosistema AFORO preservando el monolito modular (ADR-001), la arquitectura hexagonal (ADR-002), PostgreSQL 16 como fuente de verdad (ADR-003) y las optimizaciones de Spec Kit 028–034:

1. **AFORO Discover**: asistente inteligente de descubrimiento de eventos para compradores en **AFORO Web**, diferenciado de AFORO Intelligence (organizadores en Studio), reutilizando `geminiProvider` y la configuración protegida de API Core.
2. **Sistema de identidad visual unificado**: renovación de marca, familia SVG optimizada, favicons SVG/ICO, Apple Touch Icons, manifiestos, logos de autenticación, identidad de correos transaccionales, imágenes sociales y microanimaciones de carga para **AFORO Web, AFORO Studio, AFORO Access, Administrador Plus (rol en Studio), AFORO Intelligence y AFORO Discover**.
3. **Social Sharing y Open Graph**: vistas previas enriquecidas reales en HTML inicial sin JavaScript para los 200+ eventos publicados (verificando específicamente `https://aforo.tech/eventos/los-vaguens`), imágenes sociales 1200×630 profesionales con portadas verificadas, invalidación automática ante cambios, imágenes generales de los tres clientes y acciones de compartir (WhatsApp, Web Share API y copiar enlace).

## 2. Alcance funcional y criterios de aceptación

### A. AFORO Discover (compradores · Web)
- **CA-01 (Intención estructurada y catálogo real)**: El endpoint `POST /api/v1/catalog/discover/query` interpreta la intención del comprador mediante esquema JSON estricto reutilizando `geminiProvider` (`AI_MODEL`, `GEMINI_API_KEY`) y consulta exclusivamente `core.published()` en API Core. Nunca inventa eventos, precios, ubicaciones ni disponibilidad; nunca genera SQL ni ejecuta mutaciones comerciales.
- **CA-02 (Capacidades de descubrimiento)**: Soporta búsqueda en lenguaje natural, recomendaciones por género/artista/ciudad/fecha/presupuesto (total y por persona), planes individuales/en pareja/grupales, eventos gratuitos (declarando honestamente si no hay de S/ 0 y sugiriendo los más accesibles), fines de semana, comparación estructurada de eventos, enlace con Escena Local, uso opcional de preferencias autorizadas (`city`, `genres`) sin PII y navegación directa a fichas `/eventos/:slug`.
- **CA-03 (Experiencia visual propia y carga diferida)**: Buscador conversacional integrado en AFORO Web con sugerencias rápidas, panel expandible (`React.lazy` fuera del bundle inicial), tarjetas con portadas reales (`<Photo />`), estados reales de generación, cancelación (`AbortController`), recuperación ante errores/cuotas, historial controlado (≤ 6 turnos) y búsqueda clásica siempre operativa cuando Gemini no esté disponible.
- **CA-04 (Límites, privacidad y seguridad pública)**: Rate limiting por IP (por minuto y hora), concurrencia por IP y global, presupuesto diario de llamadas/tokens, longitud máxima de entrada (400 chars), timeout 18 s, `Cache-Control: private, no-store` en respuestas HTTP (nunca compartir respuestas personalizadas en caché pública), cero PII/credenciales/pagos/QR enviados a Gemini.

### B. Sistema de identidad visual
- **CA-05 (Familia SVG y diferenciación)**: Marca `aforo` en minúsculas con inspiración de onda sonora musical y variantes originales SVG optimizadas: `aforo` (Web, coral), `aforo STUDIO` (ondas inclinadas), `aforo ACCESS` (ondas en marco QR cyan), `aforo PLUS` (rol Administrador Plus dentro de Studio, lima `+`), `aforo intelligence` (chispa lima) y `aforo discover` (brújula coral/lima). Versiones clara y oscura, horizontal e isotipo independiente, y animación ligera de carga respetando `prefers-reduced-motion: no-preference`.
- **CA-06 (Activos completos y consistencia)**: Favicons SVG e ICO, Apple Touch Icons (180×180), iconos de manifiesto (192×192, 512×512) y manifests en Web, Studio y Access; logos de autenticación en los 3 frontends; plantillas HTML de correos en `backend/src/modules/identity/infrastructure/mail.ts` (verificación, recuperación e invitación a Studio); imágenes sociales generales 1200×630 (`og-web.jpg`, `og-studio.jpg`, `og-access.jpg`); cero favicons de Vite ni logos inconsistentes heredados.

### C. Social Sharing y Open Graph
- **CA-07 (HTML inicial completo sin JS)**: Cada evento publicado en `https://aforo.tech/eventos/<slug>` entrega en su HTML inicial `title`, `meta description`, `canonical`, `og:title`, `og:description`, `og:image`, `og:image:width` (1200), `og:image:height` (630), `og:image:alt`, `og:url`, `og:type`, `og:site_name`, `twitter:card` (`summary_large_image`), `twitter:title`, `twitter:description`, `twitter:image`, conservando `noindex, follow` / `X-Robots-Tag: noindex, nofollow`. Borradores, eventos privados y rutas administrativas no se exponen.
- **CA-08 (Imágenes sociales 1200×630 seguras e invalidables)**: Composición 1200×630 JPEG optimizada para WhatsApp/Telegram/Facebook/Discord usando portadas reales verificadas (catálogo nacional, portadas editoriales o `catalog_media` de Studio), sin SSRF (solo IDs UUID internos o rutas relativas en allowlist local), con parámetro de versión `?v=<hash>` derivado de portada, nombre, descripción, fecha y estado para invalidación inmediata.
- **CA-09 (Validación de 200 eventos y acciones de compartir)**: Verificación específica de `https://aforo.tech/eventos/los-vaguens`, validación automatizada de los 200 eventos publicados y acciones de compartir en AFORO Web mediante WhatsApp, Web Share API y copiar enlace con fallbacks accesibles.

### D. Rendimiento, despliegue y trazabilidad
- **CA-10 (Calidad, rendimiento y producción)**: Compilación limpia, suites de pruebas unitarias/integración/seguridad y Playwright en 6 resoluciones (360, 390, 768, 1024, 1440, 1920), medición de bundle/rendimiento antes y después, publicación en Azure y Vercel y verificación en vivo de `https://aforo.tech`, `https://studio.aforo.tech` y `https://access.aforo.tech`. Actualización de ADR/C4 si corresponde y balance completo sin `commit`, `push` ni `merge`.

## 3. Restricciones y Constitución
- Sin microservicios ni backend separado; toda lógica de servidor reside en el módulo `Catalog` (e `Identity` para plantillas de correo) de `backend/`.
- Sin facturación adicional ni servicios cloud nuevos.
- Preservar cambios locales de Spec Kit 028–034 y no modificar archivos CSS protegidos por regresión (`base.css`, `editorial.css`, `explore.css`, secciones inferiores de `home.css`).
- No realizar `git commit`, `git push` ni `git merge`.

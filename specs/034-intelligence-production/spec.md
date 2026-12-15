# 034 · Activación de AFORO Intelligence en Producción · 14 de diciembre de 2026

## Objetivo
Activar **AFORO Intelligence** en producción (`aforo-api-core` en Azure Container Apps y `studio.aforo.tech` en Vercel), reutilizando la implementación generativa existente del laboratorio original de Studio (`geminiProvider`, contratos versionados v1, cuotas por organización y proceso) y preservando el monolito modular, la arquitectura hexagonal y los avances de Spec Kit 028–033.

## Alcance funcional
1. **Cuatro capacidades generativas reales con Gemini**:
   - Creación asistida de eventos (`/api/v1/studio/ai/events/proposal`).
   - Generación y refinamiento por campo de identidad comercial (`/api/v1/studio/ai/events/refine`).
   - Propuestas de distribución de recintos (`/api/v1/studio/ai/venues/suggest`).
   - Análisis inteligente de ventas sobre agregados DEMO sin PII (`/api/v1/studio/ai/sales/insights`).
2. **Controles humanos y de seguridad**:
   - Aprobación humana explícita antes de aplicar cambios al borrador.
   - Regeneración por campo individual, edición manual y rechazo.
   - Cancelación en vuelo (`AbortController`) propagada al proveedor.
   - Validación estricta de entrada y salida contra esquema JSON (`intelligence-contracts.ts`) y suma exacta de capacidades en recintos.
   - Límites de consumo: 12 solicitudes/minuto y 2 concurrentes por organización; 8 concurrentes globales por proceso; timeout 25 s.
   - Protección de credenciales: `GEMINI_API_KEY` almacenada exclusivamente en DPAPI local (`Set-AforoCloudSecret.ps1`) y como secreto de Azure Container Apps (`gemini-key`), nunca en `VITE_*`, bundles, logs ni repositorios.
   - Aislamiento entre organizaciones (`organizations.require(org, account.id, 'ORGANIZER')`) y sin mutación de operaciones comerciales.
3. **Integración con Motion Studio (Spec Kit 033)**:
   - Estados reales de generación (`checking`, `ready`, `busy`, `cancelled`, `error`, `not_configured`, `unavailable`) en `data-ai-state`, pulso controlado mediante `useMotionSurface()` respetando `prefers-reduced-motion` y `document.hidden`, y revelación sobria (`studioReveal` / `output`).

## Restricciones y gobernanza
- Preservar monolito modular (ADR-001), arquitectura hexagonal (ADR-002), PostgreSQL 16 autoritativo (ADR-003) y avances de Spec Kit 028–033.
- No simular respuestas de IA ni contratar servicios o facturación nueva.
- No realizar `git commit`, `git push` ni `git merge`.
- Cumplimiento de Constitución I–V sin impacto en ADR ni diagramas C4 existentes.

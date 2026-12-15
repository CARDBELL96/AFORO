# Plan · Spec Kit 034 (Activación de AFORO Intelligence en Producción)

1. **Auditoría de brechas**: Inspeccionar el adaptador Gemini en API Core (`backend/src/modules/catalog/infrastructure/intelligence.ts` y `studio-http.ts`), contratos (`intelligence-contracts.ts`), cuotas (`intelligence-quota.ts`), Studio (`intelligence.tsx`, `EventIntelligence.tsx`, `VenueIntelligence.tsx`, `SalesIntelligence.tsx`), DPAPI (`scripts/cloud/Set-AforoCloudSecret.ps1`) y estado actual de Azure Container Apps (`aforo-api-core`).
2. **Almacenamiento seguro y selección de modelo real**: Almacenar `GEMINI_API_KEY` vía DPAPI (`Set-AforoCloudSecret.ps1`), consultar los modelos disponibles en `generativelanguage.googleapis.com/v1beta/models` y medir latencia y compatibilidad real con `responseJsonSchema` para elegir el modelo óptimo dentro del timeout de 25 s.
3. **Integración técnica y Motion Studio 033**:
   - Observabilidad JSON sanitizada (`studio_ai`) en `studio-http.ts`.
   - Normalización de errores HTTP y parseo defensivo en `studio/src/intelligence.tsx`.
   - Estados reales `data-ai-state` y animaciones controladas de Spec Kit 033 (`useMotionSurface`, `studioReveal`, `output`, `s2Pulse`) en `experience2.css` y vistas de Intelligence.
4. **Verificación unitaria y real contra Gemini**:
   - `backend/tests/intelligence.test.cjs` (errores `401/403`, `429`, `400/404`, `503`, `finishReason`, `thought`, suma de capacidades, `DEMO`, cuotas).
   - `npm --prefix studio test` y `npm run check`.
   - `specs/034-intelligence-production/verify-gemini.cjs`: ejecución real de las 4 capacidades + errores reales (`invalidKey`, `invalidModel`, `cancelled`, `timeout`).
5. **Despliegue autorizado en Azure y Vercel**:
   - Configurar secreto `gemini-key`, `GEMINI_API_KEY` (`secretRef`) y `AI_MODEL` en Azure Container Apps (`aforo-api-core`) preservando los 6 orígenes CORS y secretos existentes.
   - Compilar y publicar Studio (`aforo-studio` → `studio.aforo.tech`) vía `Stage-AforoVercel.ps1` y `Publish-AforoVercel.ps1 -Clients studio -Publish`.
6. **Verificación en producción (`studio.aforo.tech`)**:
   - Sesión autenticada con cuenta académica de organizador (DPAPI).
   - Confirmación de `/api/v1/studio/ai/status` → `mode: "generative"`.
   - Ejecución real en vivo de las 4 capacidades generativas, aprobación humana, regeneración por campo, aislamiento y verificación de que `GEMINI_API_KEY` no aparece en bundles ni respuestas.
   - Evidencias, métricas y procedimiento de rollback documentados en `resultados.md`.

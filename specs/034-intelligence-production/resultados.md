# AFORO Intelligence en Producción · Fase 034 · 14 de diciembre de 2026

## 1. Resumen ejecutivo y cumplimiento arquitectónico

Se activó **AFORO Intelligence** en producción sobre la rama `dev` (sin `commit`, `push` ni `merge`), reutilizando el adaptador generativo existente del laboratorio original de Studio (`geminiProvider`, contratos versionados v1 y cuotas `IntelligenceQuota`) dentro del módulo `Catalog` de API Core.

- **Monolito modular y arquitectura hexagonal**: intactos (ADR-001, ADR-002, ADR-003). Sin microservicios, sin paquetes nuevos, sin facturación adicional ni servicios externos nuevos.
- **Preservación de avances 028–033**: se conservan optimizaciones de rendimiento, Admin Plus, Studio Experience 2.0, Design System 032 y Motion Studio 033.
- **Seguridad de credenciales**: `GEMINI_API_KEY` almacenada localmente con DPAPI (`Set-AforoCloudSecret.ps1`) y en Azure Container Apps como secreto `gemini-key` referenciado vía `secretRef`. Cero apariciones en `VITE_*`, bundles, logs o repositorio (`0` fugas verificadas en 35/35 assets publicados).

---

## 2. Selección empírica del modelo Gemini

Con la credencial real almacenada en DPAPI se consultó `GET https://generativelanguage.googleapis.com/v1beta/models` (cabecera `x-goog-api-key`) y se evaluaron modelos compatibles con `generateContent`, `responseMimeType: "application/json"` y `responseJsonSchema` dentro del timeout de 25 s de API Core:

| Modelo evaluado | Resultado en `events/proposal` (15 campos) | Observación técnica |
| --- | --- | --- |
| `gemini-2.5-flash-lite` | HTTP 404 | Deprecado para cuentas nuevas según respuesta oficial de la API. |
| `gemini-2.5-flash` | Timeout (>25 s) en propuesta completa; 5377 ms en 1 campo | Pensamiento por defecto excede el presupuesto de 25 s en propuestas de 15 campos. |
| `gemini-flash-latest` | Timeout (>30 s) | Excede el presupuesto de latencia de API Core. |
| `gemini-3-flash-preview` | Timeout (>30 s) | Excede el presupuesto de latencia de API Core. |
| `gemini-3.5-flash-lite` | 3322 ms en prueba directa; HTTP 503 intermitente en pruebas consecutivas | Alta sensibilidad a picos de demanda (503). |
| **`gemini-3.1-flash-lite`** *(seleccionado)* | **HTTP 200 en 4853 ms** (y < 2 s en las demás rutas) | Estable, GA, cumple al 100 % los 4 contratos JSON estructurados con holgura bajo el timeout de 25 s. |

---

## 3. Contratos y controles conservados

Rutas autenticadas bajo `POST /api/v1/studio/ai/*` (protegidas por sesión `HttpOnly`, cuenta verificada y membresía `ORGANIZER` mediante `organizations.require(org, account.id, 'ORGANIZER')`):

| Ruta | Propósito | Controles verificados |
| --- | --- | --- |
| `POST /api/v1/studio/ai/status` | Disponibilidad del proveedor | Devuelve `{ version: 1, mode: "generative" }` cuando `AI_MODEL` y `GEMINI_API_KEY` existen en servidor. |
| `POST /api/v1/studio/ai/events/proposal` | Creación asistida e identidad comercial | Valida los 15 campos editoriales/visuales; requiere confirmación humana explícita antes de aplicar al borrador. |
| `POST /api/v1/studio/ai/events/refine` | Regeneración por campo individual | Esquema dinámico restringido al único campo solicitado; rechaza campos ajenos (p. ej. precios). |
| `POST /api/v1/studio/ai/venues/suggest` | Distribución conceptual de recinto | Valida suma exacta de capacidades y nombres únicos; bloquea reemplazo si existen entradas emitidas o reservadas. |
| `POST /api/v1/studio/ai/sales/insights` | Análisis inteligente de ventas | Exige `demo: "DEMO"`, agregados numéricos y sectores anonimizados (`Sector N`), sin PII. |

Límites en servidor (`IntelligenceQuota` + `intelligence.ts`): 12 solicitudes/minuto y 2 concurrentes por organización; 8 concurrentes globales por proceso; timeout de 25 s con propagación de `AbortSignal`.

---

## 4. Integración técnica y Motion Studio 033

- **API Core** ([studio-http.ts](../../backend/src/modules/catalog/infrastructure/studio-http.ts)): telemetría JSON sanitizada `studio_ai` en producción (`resource`, `status`, `code`, `durationMs`), sin registrar claves, prompts ni respuestas.
- **Studio Intelligence** ([intelligence.tsx](../../studio/src/intelligence.tsx), [EventIntelligence.tsx](../../studio/src/pages/EventIntelligence.tsx), [VenueIntelligence.tsx](../../studio/src/pages/VenueIntelligence.tsx), [SalesIntelligence.tsx](../../studio/src/pages/SalesIntelligence.tsx), [experience2.css](../../studio/src/styles/experience2.css)):
  - Normalización de códigos HTTP (`BODY_TOO_LARGE`, `INVALID_INPUT`, `ORIGIN_NOT_ALLOWED`, `UNSUPPORTED_MEDIA_TYPE`) y parseo JSON defensivo.
  - Exposición de `phase` (`checking`, `ready`, `busy`, `cancelled`, `error`, `not_configured`, `unavailable`) en `data-ai-state`.
  - Integración con `useMotionSurface()` y tokens de Spec Kit 033 (`studioReveal`, `output`, `s2Pulse`) con pausa automática fuera de pantalla, en pestaña oculta y bajo `prefers-reduced-motion: reduce`.

---

## 5. Resultados de pruebas

### 5.1 Pruebas unitarias y compilación local
- `npm --prefix backend test -- tests/intelligence.test.cjs`: **7/7 pasando** (incluye traducción de `401/403`, `429` cuota agotada, `400/404`, `503`, `finishReason !== STOP`, filtrado de partes `thought`, suma de capacidades/duplicados en `venues/suggest`, exigencia `demo: "DEMO"` en `sales/insights` y límites `IntelligenceQuota`).
- `npm --prefix studio run build` y `npm --prefix studio test`: **46/46 pasando**.
- `npm run check` (Web): **86/86 pasando**, `tsc --noEmit`, `vite build` y `verify-readiness.mjs` correctos.
- `git diff --check`: sin defectos de espacios en blanco.

### 5.2 Pruebas reales contra Gemini API (`verify-gemini.cjs`)
Evidencia completa: [evidencias/gemini-real.json](evidencias/gemini-real.json).

| Caso real (`gemini-3.1-flash-lite`) | Resultado | Latencia / Código |
| --- | --- | --- |
| `events/proposal` (15 campos) | OK (`mode: "generative"`) | **4853 ms** |
| `events/refine` (`slogan`) | OK (`mode: "generative"`) | **996 ms** |
| `venues/suggest` (3000 plazas exactas) | OK (`mode: "generative"`) | **1430 ms** |
| `sales/insights` (agregados DEMO sin PII) | OK (`mode: "generative"`) | **1960 ms** |
| Clave inválida real | Rechazado por proveedor | `provider_model` (HTTP 502) |
| Modelo inexistente real | Rechazado por proveedor | `provider_model` (HTTP 502) |
| Cancelación real en vuelo | Propagada por `AbortController` | `cancelled` (HTTP 499) |
| Timeout real corto (20 ms) | Controlado por `AbortSignal.timeout` | `timeout` (HTTP 504) |

---

## 6. Despliegue en producción y verificación en `studio.aforo.tech`

### 6.1 Versiones y recursos publicados (14 de diciembre de 2026)
- **Azure Container Apps (`aforo-api-core`, `rg-aforo`, `westus`)**:
  - Imagen: `ghcr.io/cardbell96/aforo-api-core@sha256:95fad53e27360a5764c250a548b6d8a8d3e87eb4a89da3426f29674501c7b03b` (ya incluía el adaptador `geminiProvider` y los 5 endpoints `/api/v1/studio/ai/*` en OpenAPI).
  - Secreto configurado: `gemini-key` (sin rotación de `jwt-secret` ni alteración de secretos previos).
  - Variables añadidas: `GEMINI_API_KEY=secretref:gemini-key` y `AI_MODEL=gemini-3.1-flash-lite`.
  - Preservados los 6 orígenes CORS (`https://aforo.tech`, `https://studio.aforo.tech`, `https://access.aforo.tech`, `https://aforo-web-coral.vercel.app`, `https://aforo-studio.vercel.app`, `https://aforo-access.vercel.app`), Redis, Resend y Mercado Pago Sandbox.
  - Estado verificado vía ARM y `/health`: `Succeeded` / `Running` (`{"service":"aforo-api-core","mode":"academic-demo"}`).
- **Vercel (`cardbell/aforo-studio`)**:
  - Despliegue: `dpl_HsdK7w6FFaSgPmUFZhCqgXFQWx4X` (`READY`), alias `https://studio.aforo.tech`.
  - Artefacto prebuilt: `test-results/aforo-034/studio/.vercel/output`.
  - Integridad verificada: **35/35** archivos JS/CSS en `https://studio.aforo.tech/assets/*` coinciden byte a byte por SHA-256 con `studio/dist/assets/*`, con **0 fugas** de claves.

### 6.2 Verificación autenticada en vivo (`verify-prod.cjs`)
Evidencia completa: [evidencias/publicado/prod-report.json](evidencias/publicado/prod-report.json).

- **Estado de proveedor en `studio.aforo.tech`**: `POST /api/v1/studio/ai/status` → HTTP 200, `mode: "generative"`.
- **Creación asistida e identidad comercial**: HTTP 200, `mode: "generative"`, 15 campos generados (`KILLA SONIC`, paleta `#0B061A`, `#4B1FA2`, `#F0C656`), transición de movimiento `data-ai-state="busy"` verificada ([01-event-proposal.jpg](evidencias/publicado/01-event-proposal.jpg)).
- **Regeneración por campo y aprobación humana**: `events/refine` (`slogan`) HTTP 200 + diálogo `.rc-confirm` + confirmación explícita aplicada solo al borrador local ([02-event-refined-applied.jpg](evidencias/publicado/02-event-refined-applied.jpg)).
- **Distribución de recintos**: `venues/suggest` HTTP 200, `mode: "generative"`, 3000 plazas exactas (`Preferente 800` + `General 2200`) ([03-venue-suggest.jpg](evidencias/publicado/03-venue-suggest.jpg)).
- **Análisis inteligente de ventas**: `sales/insights` HTTP 200, `mode: "generative"`, payload confirmado con `demo: "DEMO"` y sin PII (`payloadDemoWithoutPii: true`), 4 observaciones, 2 recomendaciones, 2 limitaciones ([04-sales-insights.jpg](evidencias/publicado/04-sales-insights.jpg)).
- **Aislamiento entre organizaciones**: solicitud autenticada a `/api/v1/studio/ai/status` con UUID de organización ajena → **HTTP 403**.
- **Errores de consola/página**: `0`.

---

## 7. Plan de Rollback

1. **Desactivar AFORO Intelligence en Azure Container Apps (sin afectar el resto de AFORO)**:
   ```powershell
   az containerapp update --name aforo-api-core --resource-group rg-aforo --remove-env-vars GEMINI_API_KEY AI_MODEL
   az containerapp secret remove --name aforo-api-core --resource-group rg-aforo --secret-names gemini-key
   ```
   API Core vuelve inmediatamente a devolver `{ version: 1, mode: "not_configured" }` en `/api/v1/studio/ai/status` sin reiniciar base de datos ni invalidar sesiones.
2. **Revertir Studio en Vercel al despliegue previo de Spec Kit 033**:
   ```powershell
   vercel promote dpl_7pmHCqHCMVmZMbKwzaVRHSBeYuQ4 --scope cardbell
   ```

---

## 8. Balance de archivos

- **Creados**:
  - `specs/034-intelligence-production/spec.md`
  - `specs/034-intelligence-production/plan.md`
  - `specs/034-intelligence-production/tasks.md`
  - `specs/034-intelligence-production/resultados.md`
  - `specs/034-intelligence-production/verify-gemini.cjs`
  - `specs/034-intelligence-production/verify-prod.cjs`
  - `specs/034-intelligence-production/evidencias/gemini-real.json`
  - `specs/034-intelligence-production/evidencias/publicado/prod-report.json`
  - `specs/034-intelligence-production/evidencias/publicado/01-event-proposal.jpg`
  - `specs/034-intelligence-production/evidencias/publicado/02-event-refined-applied.jpg`
  - `specs/034-intelligence-production/evidencias/publicado/03-venue-suggest.jpg`
  - `specs/034-intelligence-production/evidencias/publicado/04-sales-insights.jpg`
- **Modificados**:
  - `backend/src/modules/catalog/infrastructure/studio-http.ts`
  - `backend/tests/intelligence.test.cjs`
  - `studio/src/intelligence.tsx`
  - `studio/src/pages/EventIntelligence.tsx`
  - `studio/src/pages/VenueIntelligence.tsx`
  - `studio/src/pages/SalesIntelligence.tsx`
  - `studio/src/styles/experience2.css`
- **Conservados**:
  - Todos los documentos históricos, ADRs, diagramas C4, Spec Kits 001–033 y cambios previos en `dev`. Sin `commit`, `push` ni `merge`.

---

## 9. Revalidación de continuidad tras despliegue de API Core `v1.1.0` (Spec Kit 035)

Tras actualizar `aforo-api-core` en Azure Container Apps a `ghcr.io/cardbell96/aforo-api-core@sha256:eea39a885fae06cb994aed5bb3250df64ff3c04f35a6291d8e24fb4126765f2f` (`v1.1.0`, 14 de diciembre de 2026) y publicar la renovación de identidad en `https://studio.aforo.tech` (`dpl_7udVDc61Dw2SpehVZUDoeD6hqSfh`), se re-ejecutó `node specs/034-intelligence-production/verify-prod.cjs`:

- `statusMode: "generative"`, `errors: []`, `35/35` assets JS/CSS verificados por SHA-256 sin fugas (`leakedAssets: 0`).
- **4/4 capacidades generativas confirmadas en vivo**: `eventsProposal` (`15` campos, `sawBusyMotionState: true`), `eventsRefineAndHumanApproval` (`humanApprovalConfirmed: true`), `venuesSuggest` (`3000` plazas exactas), `salesInsights` (`payloadDemoWithoutPii: true`).
- **Aislamiento entre organizaciones**: HTTP `403` confirmado.
- Evidencia actualizada en [evidencias/publicado/prod-report.json](evidencias/publicado/prod-report.json).

# Tareas · Spec Kit 034

- [x] T01: Inspeccionar adaptador Gemini existente, contratos, cuotas, DPAPI y estado de Azure Container Apps.
- [x] T02: Almacenar `GEMINI_API_KEY` mediante `Set-AforoCloudSecret.ps1` (DPAPI) sin exponer la credencial.
- [x] T03: Integrar observabilidad sanitizada en API Core, normalización de errores en `intelligence.tsx` y estados reales de movimiento 033.
- [x] T04: Ejecutar pruebas unitarias (`backend/tests/intelligence.test.cjs` 7/7, `studio` 46/46, `npm run check` 86/86).
- [x] T05: Verificar disponibilidad real del modelo Gemini (`gemini-3.1-flash-lite`) y ejecutar pruebas reales contra las 4 capacidades y errores (`verify-gemini.cjs` 8/8).
- [x] T06: Configurar secreto `gemini-key` y `AI_MODEL=gemini-3.1-flash-lite` en Azure Container Apps (`aforo-api-core`) preservando configuración productiva.
- [x] T07: Compilar y publicar Studio en Vercel (`dpl_HsdK7w6FFaSgPmUFZhCqgXFQWx4X` → `https://studio.aforo.tech`).
- [x] T08: Verificar las 4 capacidades generativas en vivo en `studio.aforo.tech` con sesión autenticada, capturas y auditoría anti-fuga de claves (`verify-prod.cjs`, 35/35 assets SHA-256, 0 fugas).
- [x] T09: Consolidar `resultados.md` con contratos, pruebas, métricas, versiones, evidencias y rollback.

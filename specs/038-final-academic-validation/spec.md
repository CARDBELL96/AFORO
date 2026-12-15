# Spec Kit 038 — Validación Definitiva y Cierre Académico de AFORO

- **Fecha**: 2026-12-15
- **Asignatura**: IS-488 Arquitectura de Software (UNSCH)
- **Estado**: En ejecución
- **Restricción central**: Fase exclusivamente de validación experimental, consolidación técnica y cierre académico. Sin nuevas funcionalidades ni rediseños innecesarios. Sin `git commit`, `git push` ni `git merge`.

## 1. Propósito y Contexto Académico
Verificar de manera empírica, reproducible y honesta el grado de cumplimiento de los dos ejes fundacionales de AFORO contrastados contra la documentación original (`docs/01-analisis-de-sistema/`, `Constitution v1.0.0`, `ADR-001..009`, Modelo C4):
1. **Adquisición concurrente de entradas con disponibilidad limitada**: integridad transaccional en PostgreSQL (`0` sobreventas, `0` inventarios negativos, `0` emisiones duplicadas, idempotencia de pagos y admisión única por QR).
2. **Descubrimiento y visibilidad de eventos, artistas, recintos y escenarios locales de Ayacucho**: validación de Escena Local y AFORO Discover diferenciando explícitamente eventos DEMO de eventos reales.

## 2. Alcance de Validación
1. **Estado final del sistema**: verificación de producción (`aforo.tech`, `studio.aforo.tech`, `access.aforo.tech`, `API Core v1.1.0`), cierre de fase 037, seguridad `SEC-028-01..04` y suites completas locales (`backend`, `frontend`, `studio`, `access`).
2. **Experimentos de concurrencia CP-01 a CP-08** en infraestructura aislada local (Docker PostgreSQL 16 + Redis 7 + API Core local) con barreras de sincronización reales y verificación SQL directa de invariantes:
   - `CP-01`: 2 compradores compiten simultáneamente por 1 entrada.
   - `CP-02`: 10 compradores compiten por 1 entrada.
   - `CP-03`: 100 compradores compiten por 10 entradas.
   - `CP-04`: 1000 compradores compiten por 100 entradas.
   - `CP-05`: reintentos concurrentes de confirmación de pago DEMO (idempotencia).
   - `CP-06`: expiración de reservas y recuperación del inventario.
   - `CP-07`: intentos simultáneos de admisión con un mismo QR firmado Ed25519.
   - `CP-08`: carga sostenida y comportamiento bajo saturación.
3. **Evidencias visuales con Playwright**: demostración visual reproducible de `CP-01` (dos sesiones independientes de comprador compitiendo por 1 única entrada disponible + verificación SQL + grabación WebM) y validación regional de **Ayacucho** (Escena Local + Discover).
4. **Expediente académico consolidado**: `resultados.md`, `matriz-trazabilidad.md`, `cierre-academico.md` e inventario completo de evidencias en `specs/038-final-academic-validation/`.

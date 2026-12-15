# Tareas · Spec Kit 038 — Validación Definitiva y Cierre Académico

## Fase 1 — Contexto Académico y Spec Kit
- [x] T01: Recuperar documentación original (`docs/01-analisis-de-sistema/`, `Constitution`, `ADR-001..009`, C4, `SEC-028-01..04`) y auditar mecanismos reales de concurrencia en `backend/src/modules/{reservations,payments,access}/infrastructure/postgres.ts`.
- [x] T02: Crear `spec.md`, `plan.md` y `tasks.md` en `specs/038-final-academic-validation/`.

## Fase 2 — Estado Final del Sistema (Producción y Suites Locales)
- [x] T03: Verificar estado vivo de `https://aforo.tech`, `https://studio.aforo.tech`, `https://access.aforo.tech` y `API Core v1.1.0` (`200` eventos publicados), y comprobar PostgreSQL 16 + Redis 7 locales en Docker.
- [x] T04: Ejecutar suites de verificación completas (`backend 79/79` con `84.13%` líneas, `frontend 97/97`, `studio 51/51`, `SEC-028-01..04` cerrados).

## Fase 3 — Validación Experimental de Concurrencia (CP-01 a CP-08)
- [x] T05: Implementar y ejecutar `specs/038-final-academic-validation/run-concurrency-038.cjs` contra API Core + PostgreSQL 16 + Redis 7 aislados con barreras de sincronización reales (`CP-01` a `CP-08`) y verificación SQL directa de las 7 invariantes (`7/7 PASS`).

## Fase 4 — Evidencias Visuales CP-01 y Descubrimiento Regional (Ayacucho)
- [x] T06: Ejecutar demostración visual Playwright de `CP-01` con dos compradores concurrentes independientes (`cp01-01-initial.png`, `cp01-02-result.png`, `cp01-demo.webm` + consulta SQL de consistencia sin exponer credenciales/QR/PII).
- [x] T07: Validar descubrimiento regional de Ayacucho en Escena Local y AFORO Discover (`ayacucho-regional-report.json` + 3 capturas, diferenciando explícitamente eventos DEMO de reales).

## Fase 5 — Expediente Académico y Cierre
- [x] T08: Redactar `matriz-trazabilidad.md`, `resultados.md` y `cierre-academico.md` con todas las cifras medidas, limitaciones honestas, inventario de evidencias y balance final sin `commit`, `push` ni `merge`.

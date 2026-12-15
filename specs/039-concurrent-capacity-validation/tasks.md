# Tareas · Spec Kit 039 — Cumplimiento de 5.000 Peticiones Simultáneas

- [x] T01: Crear `spec.md`, `plan.md` y `tasks.md` en `specs/039-concurrent-capacity-validation/`.
- [x] T02: Reproducir `CP-04` con instrumentación completa (`diagnose-cp04.cjs`) e identificar la causa raíz exacta (`ECONNREFUSED` por límite Winsock `SOMAXCONN=200` en host Windows + round-trips extra dentro del lock `FOR UPDATE`).
- [x] T03: Optimizar `PgReservations.lockBuyer` y `Reservations.hold()` (sin alterar contratos ni arquitectura hexagonal), verificar `79/79` pruebas de backend, y configurar clúster de laboratorio Docker Linux (`4` réplicas API Core + `4` workers de carga con barrera `SharedArrayBuffer`/`Atomics.wait` + `net.core.somaxconn=65535`).
- [x] T04: Ejecutar validación progresiva (`100`, `500`, `1.000`, `2.500`, `5.000` solicitudes simultáneas) registrando dispersión temporal real de lanzamiento (`txSpreadMs`) y recepción (`rxSpreadMs`), con `0` errores técnicos en todos los niveles.
- [x] T05: Ejecutar escenarios obligatorios **A (3×)**, **B (3×)**, **C (3×)**, **D (5.000 mixto)** y **E (15 s sostenido)** con auditoría SQL de 7 invariantes en cada corrida (`7/7 PASS`, `0` errores técnicos, `0` sobreventas).
- [x] T06: Ejecutar pruebas de regresión de `backend` (`79/79` pasando, `84.14 %` líneas).
- [x] T07: Generar `resultados.md` y el reporte HTML visual `reporte-5000.html` para sustentación ante el docente, sin `commit`, `push` ni `merge`.

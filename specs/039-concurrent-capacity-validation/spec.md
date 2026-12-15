# Spec Kit 039 — Validación de Capacidad Concurrente (5.000 Peticiones Simultáneas)

- **Fecha**: 2026-12-15
- **Estado**: En ejecución
- **Restricción central**: Preservar obligatoriamente el **Monolito Modular**, la **Arquitectura Hexagonal (Puertos y Adaptadores)**, los contratos existentes y **PostgreSQL 16 como única fuente de verdad transaccional**. Sin microservicios, sin saturar producción, sin contratar servicios cloud, sin `git commit`/`push`/`merge`.

## 1. Problema y Requisito Bloqueante
El docente exige demostrar experimentalmente capacidad para atender al menos **5.000 peticiones simultáneas**. En la Fase 038, `CP-04` (1.000 solicitudes simultáneas sobre 100 entradas) mantuvo `0` sobreventas pero registró `684 NETWORK_ERROR`, lo cual no cumple el requisito de capacidad.

## 2. Objetivos Experimentales
1. **Diagnóstico instrumentado**: reproducir `CP-04` diferenciando fallos de cliente/generador, sockets TCP/HTTP, event loop, pool PostgreSQL, bloqueos y Redis.
2. **Optimización arquitectónica y de infraestructura aislada**: eliminar cuellos de botella comprobados manteniendo la arquitectura hexagonal, los contratos y las invariantes SQL.
3. **Rampa progresiva con barreras de sincronización**: `100`, `500`, `1.000`, `2.500` y `5.000` solicitudes simultáneas registrando dispersión temporal real de lanzamiento y recepción.
4. **Escenarios obligatorios (5.000 simultáneas + repeticiones 3× en escenarios críticos)**:
   - **A**: 5.000 solicitudes concurrentes de lectura del catálogo.
   - **B**: 5.000 solicitudes concurrentes de reserva sobre 500 entradas disponibles (`500` éxitos, `4.500` `409 SECTOR_CAPACITY_EXCEEDED`, `0` errores técnicos, `0` sobreventas).
   - **C**: 5.000 solicitudes concurrentes compitiendo por 1 única entrada (`1` éxito, `4.999` `409 SECTOR_CAPACITY_EXCEEDED`, `0` errores técnicos, `0` sobreventas).
   - **D**: Carga mixta concurrente (catálogo + reservas + pagos DEMO + validación QR).
   - **E**: Prueba sostenida con condiciones explícitas.
5. **Evidencias y reporte HTML visual**: `resultados.md`, JSONs brutos, consultas SQL de integridad y reporte HTML interactivo/visual para sustentación ante el docente.

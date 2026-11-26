# Auditoría inicial

| Requisito docente | Punto de partida |
|---|---|
| 1. Estilo | ADR-001 y C4 describen el monolito modular. Sin backend en el árbol inicial. |
| 2. Enfoque | ADR-002 y plantilla hexagonal documentados. Sin adaptadores de servidor. |
| 3. SDD | Specs 001–005 cubren la SPA y compra local. Falta corte vertical de servidor. |
| 4. REST/OpenAPI | Contratos narrados en diseño interno. Sin API ejecutable. |
| 5. BD/caché | ADR-003 prescribe PostgreSQL y Redis auxiliar. Sin mediciones. |
| 6. SOLID | Diseño de fachadas y puertos. Falta evidencia en código de servidor. |
| 7. Jest/CI | Suite Web Node test. Sin Jest, cobertura o flujo CI para API. |
| 8. Calidad | EAC-01 a EAC-06 y evidencias previas de navegador. Sin carga del servidor. |

Rama dev con cambios locales F1–F4.1. Se conserva el diseño y sus evidencias. WSL devuelve acceso denegado y docker, psql y k6 no están en PATH al inicio. Node 22 disponible.

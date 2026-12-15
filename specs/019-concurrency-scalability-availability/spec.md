# 019 — Concurrencia, escalabilidad y disponibilidad

Evaluar API Core como monolito modular hexagonal con PostgreSQL como autoridad de inventario y Redis auxiliar. La carga y los fallos se limitan al laboratorio local, con pagos simulados. Se conserva el ADR-003 y el diseño de despliegue del ADR-007.

## Criterios

- Carga de 10, 50, 100, 250 y 500 VU. 2500 VU es exploratorio.
- A 50 VU, p95 de lectura inferior a 500 ms, p95 transaccional inferior a 1000 ms, errores técnicos inferiores al 1 % y cero violaciones de integridad.
- 99,9 % es un objetivo operativo. Estimar disponibilidad exige una ventana observada y un indicador de solicitudes válidas exitosas.
- Separar rechazos comerciales de fallos técnicos. Registrar JSON, evidencia SQL, hardware, latencias, throughput y recursos.
## Extensión de ingeniería extrema

Prioridad: diagnosticar el ingreso TCP de 500 compradores con tres repeticiones comparables antes de elevar la carga. Separar sesión DEMO simultánea y sesión preparada, y medir comparación directa frente a proxy y una a tres réplicas. Cinco réplicas y niveles superiores quedan condicionados a estabilidad del anfitrión. No se reducen los umbrales, autenticación ni integridad de 019.

Criterios adicionales:

- Los fallos deben clasificarse por punto observado y una respuesta ambigua debe conciliarse con PostgreSQL.
- La resistencia registra al menos 30 minutos a carga sostenida antes de declarar estabilidad prolongada.
- El dashboard distingue resultado, configuración, artefacto y datos que aún no se midieron.

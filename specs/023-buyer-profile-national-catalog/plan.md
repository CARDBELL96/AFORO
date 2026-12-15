# Plan

Baseline en dev con trabajo local previo en Web, Studio, API Core, pruebas y documentación. Alcance local. Se conservan el monolito modular y los puertos de Identity y Catalog. Los nuevos datos son académicos y quedan identificados como DEMO. Se conserva el historial de Git y el seed se ejecuta exclusivamente contra una base local de demostración dedicada.

1. Reutilizar los contratos de Identity. Extender la persistencia con migraciones aditivas.
2. Reutilizar el directorio y los eventos del laboratorio. Publicarlos con inventario transaccional y vincular el directorio a la proyección de Core.
3. Verificar con suites de Web y Core, pruebas de aislamiento, dos ejecuciones del seed y Playwright en escritorio y móvil.

Compuertas G01–G07, G09 y G10 aplicables. G08 no aplica a medición de capacidad, puesto que el flujo de venta se conserva.

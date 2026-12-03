# Decisiones de investigación F1

- Selección: featured + vigencia de effectiveEnd, inicio ascendente e identidad estable. El filtro normal no desempata empates y no se modifica para evitar afectar otras vistas.
- Publicación y prioridad: no existen en AforoEvent. No simularlos ni crear una prioridad arbitraria para un catálogo con un solo featured.
- Reloj: consumir now del store para coherencia con la demostración; el título muestra que el contenido es DEMO.
- Fotografía: usar image.photo con Photo mode=photo, respetando objectPosition y respaldo image.poster.
- Color: calibración editorial del evento existente, sin lectura de píxeles en navegador y con variables en section.hero. Colores base globales intactos.
- Carga: no renderizar datos parciales; reservar geometría del Hero durante loading. Con error o sin candidato, usar composición institucional.
- Pruebas: mantener todas las pruebas 001 y la fuente CSS global; documentar sus límites sin modificar expectativas.

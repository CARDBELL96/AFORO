# Matriz de catálogo propuesta F2

**Artistas/propuestas**: lista aprobada por dirección el 2026-11-20. **Distribución temporal, ciudad, precios y conceptos visuales**: propuestas DEMO para revisión del plan; no son conciertos, tarifas o disponibilidades confirmados.

Todos los títulos visibles incorporarán contexto DEMO. Se crearán tres sectores de demostración por propuesta cuando corresponda, con precios y disponibilidad coherentes. Los importes de esta tabla son el precio mínimo orientativo ficticio, no una tarifa oficial.

| # | Propuesta aprobada | Clasificación / género existente | Ciudad DEMO | Fecha DEMO propuesta | Desde DEMO (PEN) | Dirección visual propuesta |
|---|---|---|---|---|---|---|
|1|The 1975 — AFORO Sessions|TOP; `rock-indie` (Indie / Alternative)|Lima| 18/12/2026 |180|Monocromo, negativo fotográfico/escénico o arte tipográfico original; contraste editorial. Paleta final después de aprobar portada.|
|2|Cigarettes After Sex|`rock-indie` (Dream Pop / Slowcore)|Arequipa| 19/12/2026 |150|Monocromático atmosférico y melancólico; textura neblina, sin imitar una portada protegida.|
|3|Mustard Service|`rock-indie` (Indie Rock / Zest Pop)|Trujillo| 20/12/2026 |85|Retro cálido y analógico, ocre y crema, composición distinta de CAS.|
|4|Los Vaguens|`rock-indie` (Indie / Alternativo)|Ayacucho| 26/12/2026 |45|Underground/editorial; verificar identidad y referencias de la propuesta antes de atribuir imágenes. Sin foto, arte DEMO tipográfico.|
|5|Coldplay — Colors Experience|Destacado; `rock-indie` (Pop Rock)|Lima| 09/01/2027 |240|Luz escénica controlada y campos de color; sin apropiarse de campañas oficiales.|
|6|Bad Bunny — Urban Night|Popular; `urbana`|Lima| 15/01/2027 |220|Escena nocturna y contraste urbano, composición sobria con fotografía autorizada o arte DEMO.|
|7|Feid — Ferxxo Session|Popular; `urbana` (Reguetón)|Arequipa| 22/01/2027 |160|Acento verde moderado y textura nocturna; no usar logo ni material oficial sin permiso.|
|8|RÜFÜS DU SOL — After Dark|Destacado; `electronica`|Cusco| 29/01/2027 |170|Paisaje atmosférico/escenario, azul profundo y luz ámbar; sin patrones circulares repetidos.|
|9|Martin Garrix — Electronic Night|Popular; `electronica` (EDM)|Lima| 30/01/2027 |180|Geometría lumínica de escenario y contraste cian discreto, composición propia.|
|10|Mon Laferte — Noche de Autor|Editorial; `rock-indie` (Alternativo)|Cusco| 05/02/2027 |110|Retrato autorizado o ilustración editorial original, luz cálida y granate.|
|11|Grupo 5 — Fiesta Norteña|Nacional; `cumbia-chicha`|Trujillo| 27/12/2026 |70|Cumbia norteña, gráfica escénica cálida, sin sustituir a la banda por otra foto.|
|12|Corazón Serrano — En Vivo|Nacional; `cumbia-chicha`|Huancayo| 16/01/2027 |65|Gráfica tropical coral y crema, fotografía autorizada o arte DEMO propio.|
|13|Armonía 10 — Noche de Cumbia|Nacional; `cumbia-chicha`|Arequipa| 23/01/2027 |60|Tipografía rítmica y ámbar oscuro; estructura visual diferente a Grupo 5.|
|14|Daniela Darcourt — Salsa Night|Nacional; `fiestas` (Salsa)|Lima| 06/02/2027 |90|Luz teatral y ritmo salsero; detalles cálidos con fondo neutro.|
|15|Eva Ayllón — Raíces del Perú|Cultural; `cultura` (Música criolla)|Lima| 12/02/2027 |100|Editorial criollo, textura de papel y luz íntima; evitar clichés o atribuciones fotográficas falsas.|
|16|Pelo D'Ambrosio — Sonidos Andinos|Regional; `cultura` (Andino)|Huancayo| 19/02/2027 |55|Montaje original inspirado en paisaje andino, tonos tierra y aire tipográfico.|
|17|Damaris — Encuentro Andino|Cultural; `cultura` (Fusión andina)|Ayacucho| 20/02/2027 |50|Textura/ilustración cultural original y acentos contenidos; imagen auténtica solo con procedencia.|
|18|Los Mirlos — Psicodelia Amazónica|Regional; `cumbia-chicha` (Cumbia amazónica)|Iquitos| 27/02/2027 |65|Vegetación/psicodelia editorial original, verdes y amarillo moderados; sin fondo de concierto repetido.|
|19|Mar de Copas — Rock Peruano|Nacional; `rock-indie` (Rock)|Arequipa| 05/03/2027 |80|Rock editorial, luz lateral y duotono desaturado; composición propia.|
|20|Festival de Bandas Ayacuchanas|Regional; `festivales` (Multigénero)|Ayacucho| 12/03/2027 |35|Afiche colectivo original, jerarquía de festival sin inventar nombres de bandas confirmadas.|

## Reglas de interpretación

- Son veinte propuestas distintas, no veinte conciertos confirmados. Su mención no implica patrocinio, permiso de fotografía, venta autorizada o relación comercial con los artistas.
- Se proponen espacios con nombres como «Escenario DEMO — Lima» o «Patio DEMO — Ayacucho», y direcciones/coordenadas de demostración claramente identificadas. No anunciar reservas en recintos reales.
- `featured=true` para The 1975, Coldplay y RÜFÜS DU SOL. El 27/11 del TOP precede al 05/12 y 12/12 de los otros destacados, por lo que la función F1 existente lo selecciona sin prioridad nueva ni hardcode por artista. Si en el futuro cambia la vigencia, se aplica el fallback o siguiente destacado ya previsto por F1.
- Las etiquetas TOP, Popular, Nacional, Cultural y Regional son clasificación editorial, no estados de venta ni nuevos géneros. Conservar los siete `GenreId`; los subgéneros se expresan en tags y textos.
- La dirección visual no constituye un activo listo para publicación. Ningún archivo gráfico se crea ni descarga durante este punto de control.

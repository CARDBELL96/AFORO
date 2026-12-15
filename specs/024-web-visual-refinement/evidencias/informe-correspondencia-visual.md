# Informe de Correspondencia Visual y Curaduría Fotográfica — Fase 024

- **Fecha**: 2026-12-07
- **Rama**: `dev`
- **Estado de la fase**: **Pendiente de aprobación visual del Product Owner** (`195/200` portadas con fotografía real verificada; `5/200` correspondientes únicamente a *Chechito* conservados honestamente como *Pendiente de material autorizado* sin sustituciones engañosas).
- **Galería de revisión visual (200 portadas)**: [galeria-200-portadas.html](galeria-200-portadas.html)
- **Matriz fotográfica completa**: [matriz-fotografica.json](matriz-fotografica.json)
- **Auditoría resumida**: [audit-medios.json](audit-medios.json)

---

## 1. Causa raíz del rechazo anterior y corrección metodológica

La primera entrega automática utilizó búsquedas textuales abiertas en Wikimedia Commons, lo que introdujo correspondencias graves (cruceros asociados a *Armonía 10*, astronautas a *Arctic Monkeys*, satélites a *William Luna*, mariposas a *Damaris*, iglesias a *Corazón Serrano* y equipos eléctricos a *Grupo 5*).

En esta reconstrucción se **eliminó por completo la descarga automática por coincidencia textual** y se purgaron los **532** archivos WebP previos de `frontend/public/img/national-024/`. Se aplicó un protocolo documental y visual en tres etapas:

1. **Investigación documental estructurada** ([research-documentary.mjs](../research-documentary.mjs)): consulta de entidades exactas en Wikipedia ES/EN, Wikidata (`P18`, `P373`) y categorías específicas de conciertos en Wikimedia Commons (`Category:<Artista> in concert`, `Category:Hip hop concerts`, `Category:Electronic music festivals`, `Category:Music festivals in Peru`, `Category:Salsa concerts`, `Category:Heavy metal concerts`, `Category:Jazz concerts`, etc.).
2. **Inspección visual multimodal obligatoria**: se generaron 15 planchas de contacto numeradas (`artists-1.png`–`artists-6.png` y `genres-1.png`–`genres-9.png`, 223 candidatas en total) y cada fotografía candidata fue inspeccionada visualmente antes de ser aprobada o rechazada.
3. **Curaduría editorial no destructiva** ([apply-curated-catalog.mjs](../apply-curated-catalog.mjs)): se conservaron los **200 identificadores**, sectores, precios, inventarios y cobertura nacional; se limpiaron en proyección editorial los nombres repetitivos y artificiales de los 91 encuentros colectivos regionales (`Proyecto Urubamba · Proyecto Urubamba`, sufijos `AFR-NAC-*`, etc.), manteniendo todos los eventos identificados como **DEMO académico**.

---

## 2. Balance de clasificación de los 200 eventos

| Clasificación | Cantidad | Porcentaje |
| --- | ---: | ---: |
| **Fotografía del concierto verificada** | 58 | 29,0 % |
| **Fotografía del artista verificada** | 40 | 20,0 % |
| **Fotografía referencial del espectáculo** | 97 | 48,5 % |
| **Pendiente de material autorizado** | 5 | 2,5 % |
| **Ilustraciones / IA / Contenido ajeno** | **0** | **0,0 %** |
| **Total del catálogo** | **200** | **100,0 %** |

- **Activos WebP únicos inspeccionados y generados en fase 024**: `109` fotografías reales (`480w` y `1280w` / nativa), más las `20` portadas verificadas del catálogo F2.1 original (`frontend/src/data/photography.ts`).

---

## 3. Verificación por artista real (22 artistas en el catálogo nacional)

### Artistas verificados documental y visualmente (21 de 22 artistas · 84 eventos nacionales)

*(Se conservan las 18 agrupaciones verificadas en la ronda inicial y se incorporan 3 agrupaciones resueltas mediante investigación ampliada en Flickr CC y YouTube Creative Commons con verificación de licencia en origen e inspección visual directa):*

| Artista | Eventos nac. | Estado | Evidencia visual verificada |
| --- | ---: | --- | --- |
| **Agua Marina** | 4 | Verificada (concierto/artista) | `Concierto-agua-marina-piura-2024.jpg` (escenario con pantallas LED en Piura 2024) y `José Quiroga Querevalú 2024.jpg` (bajo en vivo). Se rechazó afiche callejero (`A001`). |
| **Arctic Monkeys** | 3 | Verificada (concierto) | Royal Albert Hall 2018 (`A005`), Roskilde Festival 2014 (`A006`), HSBC Arena (`A008`). |
| **Armonía 10** | 4 | Verificada (concierto) | Fotograma de concierto en vivo en Huacho (`https://www.youtube.com/watch?v=k1aEi8WH6ZM`, *Transparencia Informativa*, **CC BY 3.0** verificado en página de origen, `Y06`): vocalistas y orquesta con sus camisas a cuadros rojiblancas características; franjas negras de letterbox recortadas limpiamente (`640×360`). |
| **Cigarettes After Sex** | 3 | Verificada (concierto/artista) | Greg Gonzalez en guitarra en vivo (`A013`) y banda completa en Positivus 2017 (`A011`, `A015`). |
| **Coldplay** | 3 | Verificada (concierto) | Global Citizen Hamburgo (`A016`) y Manchester 2023 (`A017`, `A020`). |
| **Corazón Serrano** | 5 | Verificada (concierto) | Cinco tomas reales de escenario con vocalistas, orquesta y logotipo en vivo (`CS 01`–`CS 06`: `A021`–`A025`). |
| **Damaris** | 6 | Verificada (artista) | `Damaris gtr GAM.jpg` con guitarra acústica y charangos (`A026`) y `DAMARIS PERUANA ALTA.jpg` (`A027`). |
| **Gorillaz** | 3 | Verificada (concierto) | Tres tomas en vivo en All Points East 2022 (`A030`, `A031`, `A032`). |
| **Grupo 5** | 5 | Verificada (artista) | `Christian_Yaipén_en_Cuando_pienses_en_volver.jpg` (Visit Peru, CC BY 3.0), verificado visualmente en `grupo5.jpg`. |
| **Libido** | 2 | Verificada (concierto) | Presentación en vivo con iluminación roja (`A037`) y concierto 2009 (`A039`). Rechazadas tomas borrosas de backstage (`A035`, `A036`). |
| **Los Mirlos** | 4 | Verificada (concierto/artista) | Yaam 2017 con trajes verdes (`A042`, `A043`, `A044`) y Jorge Rodríguez en Muffatwerk (`A040`). |
| **Los Shapis** | 4 | Verificada (concierto) | Presentación real en vivo en el Museo de Arte de Lima — MALI (`A045`, `A046`, `A048`, `A049`). |
| **Manuelcha Prado** | 6 | Verificada (concierto/artista) | Guitarra andina en vivo 2012 (`A051`) y retrato con guitarra 2013 (`A050`). Rechazadas coincidencias erróneas (`John Kuipers`, `Roxana Gutierrez Franco`). |
| **Mar de Copas** | 2 | Verificada (concierto) | Dos tomas reales en escenario (`Mar de copas.jpg` `A054`, `Mar de copas 2.jpg` `A055`). Rechazados mural de afiches y lista de temas en papel (`A056`, `A057`). |
| **Pelo D’Ambrosio** | 6 | Verificada (concierto) | Tres fotogramas HD (`1280×720`) de conciertos reales en vivo con licencia **CC BY 3.0** verificada en origen: guitarra blanca en escena (`https://www.youtube.com/watch?v=iUwKlQvlvKY`, `Y10`), *Serenata a Huancayo 2017* (`https://www.youtube.com/watch?v=3bwrdQ9CGsE`, `Y08`) y *Lurín 2015* (`https://www.youtube.com/watch?v=55BG1bZcgUM`, `Y09`). Identidad corroborada adicionalmente con fotografía Flickr `CC BY-SA 2.0` (`https://www.flickr.com/photos/destacados_peru/5659341380/`). |
| **Radiohead** | 3 | Verificada (concierto) | Montreal 2018 (`A059`), Madrid (`A061`), Le Zénith París (`A063`). Rechazado collage compuesto (`A060`). |
| **Tame Impala** | 3 | Verificada (concierto) | Flow Festival Helsinki 2019 (`A064`), escenario psicodélico (`A066`), Lyon (`A068`). |
| **The 1975** | 3 | Verificada (concierto) | Escenario neón magenta (`A073`), Open'er Festival (`A072`), Glastonbury (`A071`). |
| **The Strokes** | 3 | Verificada (concierto/artista) | Corona Capital 2019 (`A074`), escenario en vivo 2010 (`A078`), banda completa (`A077`). Rechazados collages (`A075`, `A076`). |
| **Uchpa** | 6 | Verificada (concierto) | Dos fotogramas HD (`1280×720`) de conciertos reales en vivo con licencia **CC BY 3.0** verificada en origen: *Uchpa @ Lima Vive Rock 2014* con Danzante de Tijeras sobre escenario nocturno (`https://www.youtube.com/watch?v=j1rgPk2hXbU`, `Y12`) y presentación al aire libre con danzantes y banda (`https://www.youtube.com/watch?v=a6VMfxvRzKk`, `Y13`). |
| **William Luna** | 6 | Verificada (artista) | Retrato documental autenticado `William Luna.jpg` (CC BY-SA 4.0, `A084`). |

### Artista conservado como *Pendiente de material autorizado* (1 artista · 5 eventos nacionales)

| Artista | Eventos pendientes | Motivo documental y visual |
| --- | ---: | --- |
| **Chechito** | 5 | Tras investigar sistemáticamente Wikipedia (`Q136692667`), Wikimedia Commons, Openverse, Flickr (CC y feed público) y 8 consultas en YouTube Creative Commons, **no se encontró ninguna fotografía ni fotograma del artista con licencia libre verificable**. Las coincidencias halladas (`gonzak/2946086462` en Flickr de 2008 `CC BY-NC-ND`, bandas tributo *Imparables de la Cumbia*, *Agrupación Cómplices de Arica* y homónimos en Colombia) fueron todas rechazadas en inspección visual. No se incorporan imágenes no autorizadas al producto. |

### Candidatas adecuadas identificadas SIN autorización libre comprobada (NO incorporadas al producto)

Se documentan para referencia editorial o eventual solicitud directa de permiso, sin descargarlas ni incorporarlas a AFORO:

- **Uchpa**:
  - Fotografías de concierto en el **LUM — Lugar de la Memoria (Ministerio de Cultura)** en Flickr (`https://www.flickr.com/photos/143301808@N07/45812715922/`, `https://www.flickr.com/photos/143301808@N07/45137683894/`, `https://www.flickr.com/photos/143301808@N07/45862060171/`) — licencia verificada en origen: *Todos los derechos reservados*.
  - Registro institucional del concierto de Uchpa y La Sarita en el **Gran Teatro Nacional (2015)** en `gob.pe` y `andina.pe` — sin licencia CC explícita.
- **Pelo D’Ambrosio**:
  - Galerías institucionales de *Mi primer sinfónico (2024)* y *Teatro en Grande* en `granteatronacional.pe` y `tvperu.gob.pe` — sin licencia CC explícita.
- **Armonía 10**:
  - Notas institucionales del **Ministerio de Cultura** por el reconocimiento *Personalidad Meritoria de la Cultura* (R.M. N° 000214-2022-DM/MC) en `gob.pe` — sin licencia CC explícita.
- **Chechito (Sergio Romero)**:
  - Cobertura de prensa y promoción de *Chechito y Orquesta* en `conciertos.com.pe`, `trome.com`, `exitosanoticias.pe`, y videos del canal oficial en YouTube — todos bajo *Todos los derechos reservados* / licencia estándar de YouTube (requieren autorización escrita del equipo del artista o fotógrafo titular para su incorporación).

---

## 4. Verificación de espectáculos colectivos regionales (91 eventos · 6 categorías)

Todas las fotografías referenciales seleccionadas muestran escenarios en vivo, agrupaciones, orquestas o público de conciertos reales del género correspondiente, **excluyendo retratos de celebridades ajenas** y rechazando explícitamente tickets escaneados (`G017`), estructuras vacías (`G030`), letreros diurnos (`G031`), fuentes escultóricas (`G035`), muros vegetales (`G046`), afiches enmarcados (`G071`) y mapas de cruceros (`G111`, `G112`):

- **`urbana`** (23 eventos): 6 tomas de escenario nocturno, siluetas de MC frente al público y cabina DJ (`G001`, `G006`, `G007`, `G015`, `G016`, `G018`).
- **`electronica`** (18 eventos): 11 tomas de escenarios LED, cabinas de DJ y pistas electrónicas nocturnas (`G023`, `G026`, `G027`, `G028`, `G033`, `G034`, `G036`, `G038`, `G041`, `G042`, `G044`).
- **`festivales`** (16 eventos): 8 tomas de festivales reales, incluyendo **Festival Selvámonos (Oxapampa, Perú)** (`G063`) y **Festival Internacional de la Salsa a la Chalaca (Callao, Perú)** (`G056`, `G064`), además de escenarios masivos nocturnos (`G045`, `G047`–`G050`).
- **`fiestas`** (14 eventos): 10 tomas de orquestas de salsa, percusión y vientos en vivo (incluyendo Callao `G056`, `G067` y Festival Mundial de Salsa `G077`).
- **`metal-punk`** (10 eventos): 10 tomas distintas de bandas de metal/punk en vivo con iluminación escénica y público (`G093`, `G095`, `G096`, `G098`, `G099`, `G101`, `G102`, `G104`, `G107`, `G114`).
- **`jazz-acustica`** (10 eventos): 10 tomas distintas de cuartetos, clubes de jazz, secciones de vientos y orquestas acústicas en vivo (`G125`, `G126`, `G128`–`G130`, `G133`, `G136`–`G139`).

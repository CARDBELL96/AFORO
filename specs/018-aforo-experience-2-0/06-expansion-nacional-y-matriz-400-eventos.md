# 06 — Expansión Nacional: Informe Demográfico-Cultural y Matriz de 400 Eventos

**Feature:** `specs/018-aforo-experience-2-0/`  
**Fecha:** 2026-12-05  
**Agente responsable:** Antigravity — Perfil Neon (`aforo-antigravity-neon`)  
**Alcance:** Investigación territorial del Perú y asignación metodológica de **400 eventos demostrativos adicionales** (preservando intactos los 20 eventos existentes en el catálogo).

> **Convención de honestidad técnica (Constitution Principio IV):**
> - `[DATO OFICIAL]`: información proveniente de fuentes institucionales (INEI, Ministerio de Cultura, MINCETUR, UNESCO).
> - `[ESTIMACIÓN]`: rangos demográficos o ponderaciones derivadas de reportes públicos oficiales.
> - `[PROPUESTA]`: decisiones de diseño y asignación de eventos demostrativos para AFORO Experience 2.0.

---

## 1. Marco Territorial y Fuentes Oficiales

1. **División Político-Administrativa y UBIGEO (`[DATO OFICIAL]` — INEI)**:
   - El Perú se organiza oficialmente en **25 circunscripciones de primer nivel**: **24 departamentos** más la **Provincia Constitucional del Callao (`07`)**, codificadas mediante el sistema **UBIGEO de 6 dígitos (`DDPPDD`)** donde `DD` (`01`–`25`) representa el departamento/región, `PP` la provincia y `DD` final el distrito.
   - **Tratamiento administrativo de Lima (`15`)**: por su peso demográfico y régimen municipal especial, en AFORO Experience 2.0 se desagrega en dos unidades operativas manteniendo el código oficial:
     - **Lima Metropolitana (`1501`)**: Provincia de Lima con sus **43 distritos** (`[DATO OFICIAL]` INEI).
     - **Lima Provincias (`1502`–`1510`)**: las 9 provincias restantes del departamento (Barranca, Cajatambo, Canta, Cañete, Huaral, Huarochirí, Huaura, Oyón, Yauyos).
2. **Concentración Demográfica (`[DATO OFICIAL]` / `[ESTIMACIÓN]` — INEI Proyecciones 2024–2025)**:
   - Población nacional estimada: **~34.0 – 34.3 millones de habitantes**.
   - **Lima Metropolitana (`1501`)**: concentra **~9.6 – 10.4 millones** (~30 % del país; solo San Juan de Lurigancho supera 1.1 M).
   - **Callao (`07`)**: **~1.09 millones**.
   - **Macro-departamentos regionales (>1.8 M)**: Piura (~2.11 M), La Libertad (~2.05 M), Arequipa (~1.81 M).
   - **Departamentos intermedios (1.2 – 1.4 M)**: Cajamarca, Junín, Cusco, Lambayeque y Áncash.
3. **Actividad Cultural y Patrimonio (`[DATO OFICIAL]` — Ministerio de Cultura / UNESCO / `puntosdecultura.pe`)**:
   - El Geoportal del Ministerio de Cultura y la Red Nacional de **Puntos de Cultura** evidencian focos de altísima densidad cultural que superan con creces su peso meramente demográfico:
     - **Cusco**: Inti Raymi, Corpus Christi, Qoyllur Rit'i, Q'eswachaka (UNESCO), fuerte escena teatral/indie.
     - **Puno**: Festividad de la Virgen de la Candelaria (UNESCO), Sikuris, Arte Textil de Taquile, capital del folklore.
     - **Ayacucho**: Carnaval Ayacuchano (Patrimonio Cultural de la Nación), Semana Santa, retablos, escena universitaria y folklórica viva.
     - **Arequipa**: Danza del Wititi del Colca (UNESCO), picanterías patrimoniales, sólida escena rock/indie y centros culturales.
     - **La Libertad**: Marinera Norteña, Huanchaco, tradición mochica y escena musical norteña.
     - **Amazonía y Sierra Norte/Centro**: Fiesta de San Juan (Loreto, San Martín, Ucayali), Carnaval de Cajamarca, Fiesta de la Vendimia (Ica), Oxapampa/Villa Rica (Pasco).
4. **Dinamismo Turístico Interno y Receptivo (`[DATO OFICIAL]` — MINCETUR / Observatorio Turístico Nacional 2024–2025)**:
   - **Liderazgo nacional**: **Cusco** (principal destino receptivo internacional: Machu Picchu, Valle Sagrado) y **Lima** (principal emisor interno y puerta de entrada aérea).
   - **Corredor Sur y Escapadas**: **Ica** (Paracas, Islas Ballestas, Nasca — Top 3–5 en visitas), **Arequipa** (Santa Catalina, Colca) y **Puno** (Lago Titicaca).
   - **Norte y Amazonía**: **Piura** (playas de Máncora/Órganos y fuerte gasto interno), **La Libertad** (Chan Chan, Moche) y **Loreto** (epicentro de turismo amazónico).

---

## 2. Metodología de Ponderación (`[PROPUESTA]`)

Para **evitar reducir la asignación exclusivamente al tamaño poblacional** (que concentraría >35 % en Lima y dejaría a regiones amazónicas o altoandinas con 1–2 eventos), se aplica un modelo multicriterio:

- **35 % Población y masa urbana** (INEI).
- **25 % Densidad cultural, festividades y Puntos de Cultura** (MINCUL).
- **25 % Flujo turístico interno y receptivo** (MINCETUR).
- **15 % Piso de representación regional garantizado**: mínimo **6 eventos demostrativos** en cada una de las 26 unidades territoriales, asegurando que ningún departamento aparezca vacío en **Escena Local**.

Resultado clave: **Lima Metropolitana recibe el 20.0 % (80/400)** —por debajo de su ~30 % poblacional—, redistribuyendo ese 10 % excedente hacia regiones de alto valor cultural, turístico y representación amazónica/andina.

---

## 3. Matriz Oficial de Distribución de los 400 Eventos Demostrativos (`[PROPUESTA]`)

| # | UBIGEO | Circunscripción | Macro-región | Ciudades / Provincias / Distritos Clave | Población Ref. (`[ESTIMACIÓN]` INEI) | Ejes Culturales y Turísticos (MINCUL / MINCETUR) | Eventos Propuestos | % |
| :-: | :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: |
| 1 | `1501` | **Lima Metropolitana** | Costa Centro | Miraflores, Barranco, Cercado, San Miguel, Surco, San Borja, Los Olivos, SJL, Chorrillos | ~10.1 M | Hub conciertos, teatro, ferias, electrónica, indie, cumbia | **80** | 20.0 % |
| 2 | `08` | **Cusco** | Sierra Sur | Cusco, Wanchaq, Santiago, Urubamba, Ollantaytambo, Sicuani | ~1.38 M | Turismo receptivo #1, cultura viva, festivales andinos/fusión | **30** | 7.5 % |
| 3 | `04` | **Arequipa** | Sierra/Costa Sur | Arequipa, Yanahuara, Cayma, Cerro Colorado, Chivay, Mollendo | ~1.81 M | Rock/indie, centros culturales, gastronomía, Colca | **26** | 6.5 % |
| 4 | `13` | **La Libertad** | Costa/Sierra Norte | Trujillo, Víctor Larco, Huanchaco, Pacasmayo, Otuzco | ~2.05 M | Marinera, cumbia norteña, festivales de playa y cultura mochica | **22** | 5.5 % |
| 5 | `20` | **Piura** | Costa Norte | Piura, Castilla, Máncora, Talara, Sullana, Catacaos | ~2.11 M | Cumbia/tropical, turismo de playas, artesanía y ferias | **20** | 5.0 % |
| 6 | `05` | **Ayacucho** | Sierra Centro-Sur | Ayacucho (Huamanga), Carmen Alto, San Juan Bautista, Huanta, Quinua | ~0.67 M | Carnaval, Semana Santa, música andina, arte popular, vida universitaria | **18** | 4.5 % |
| 7 | `21` | **Puno** | Sierra Sur | Puno, Juliaca, Chucuito, Lago Titicaca | ~1.24 M | Capital del folklore, Candelaria, sikuris, turismo lacustre | **16** | 4.0 % |
| 8 | `11` | **Ica** | Costa Sur | Ica, Paracas, Chincha Alta, Pisco, Nasca | ~1.04 M | Vendimia, música afroperuana (Chincha), Paracas, escapadas | **16** | 4.0 % |
| 9 | `14` | **Lambayeque** | Costa Norte | Chiclayo, Pimentel, Lambayeque, Ferreñafe | ~1.35 M | Cumbia norteña, museos Sipán/Tumbas Reales, ferias gastronómicas | **16** | 4.0 % |
| 10 | `12` | **Junín** | Sierra/Selva Centro | Huancayo, El Tambo, Tarma, Jauja, La Merced (Chanchamayo) | ~1.38 M | Huaylarsh, rock/cumbia huanca, selva central | **16** | 4.0 % |
| 11 | `06` | **Cajamarca** | Sierra Norte | Cajamarca, Baños del Inca, Jaén, Celendín | ~1.45 M | Carnaval de Cajamarca, música folklórica, ferias regionales | **14** | 3.5 % |
| 12 | `07` | **Callao (Prov. Const.)** | Costa Centro | Callao Monumental, La Punta, Bellavista, La Perla, Ventanilla | ~1.09 M | Salsa, arte urbano/Monumental Callao, festivales portuarios | **14** | 3.5 % |
| 13 | `02` | **Áncash** | Sierra/Costa Norte | Huaraz, Independencia, Chimbote, Nuevo Chimbote, Caraz | ~1.20 M | Turismo de montaña (Cordillera Blanca), festivales andinos y costa | **14** | 3.5 % |
| 14 | `16` | **Loreto** | Selva Norte | Iquitos, Punchana, Belén, Nauta, Yurimaguas | ~1.05 M | Cumbia amazónica, Fiesta de San Juan, arte y naturaleza amazónica | **12** | 3.0 % |
| 15 | `1502–10` | **Lima Provincias** | Costa/Sierra Centro | Huacho (Huaura), Barranca, Huaral, Cañete, Lunahuaná | ~0.98 M | Turismo de cercanía, gastronomía, vendimia/aventura en Lunahuaná | **10** | 2.5 % |
| 16 | `22` | **San Martín** | Selva Norte | Tarapoto, Morales, Moyobamba, Lamas | ~0.93 M | Turismo selvático, San Juan, ferias de café/cacao y música tropical | **10** | 2.5 % |
| 17 | `23` | **Tacna** | Costa Sur | Tacna, Gregorio Albarracín, Pocollay | ~0.39 M | Turismo fronterizo, teatro, festivales urbanos y gastronomía | **8** | 2.0 % |
| 18 | `10` | **Huánuco** | Sierra/Selva Centro | Huánuco, Amarilis, Tingo María | ~0.76 M | Negritos de Huánuco, puerta a la selva, ferias culturales | **8** | 2.0 % |
| 19 | `25` | **Ucayali** | Selva Centro | Pucallpa (Callería), Yarinacocha | ~0.62 M | Arte shipibo-konibo, cumbia amazónica, Fiesta de San Juan | **7** | 1.75 % |
| 20 | `01` | **Amazonas** | Selva/Sierra Norte | Chachapoyas, Bagua Grande, Leymebamba | ~0.43 M | Kuélap, Raymi Llaqta, ferias de café y música tradicional | **7** | 1.75 % |
| 21 | `03` | **Apurímac** | Sierra Sur | Abancay, Andahuaylas | ~0.43 M | Carnaval apurimeño, música andina, tradición literaria | **6** | 1.5 % |
| 22 | `18` | **Moquegua** | Costa/Sierra Sur | Moquegua (Mariscal Nieto), Ilo | ~0.20 M | Patrimonio vitivinícola/pisco, escena portuaria y cultural | **6** | 1.5 % |
| 23 | `24` | **Tumbes** | Costa Norte | Tumbes, Zorritos, Punta Sal | ~0.26 M | Playas norteñas, gastronomía marina, música tropical fronteriza | **6** | 1.5 % |
| 24 | `09` | **Huancavelica** | Sierra Centro | Huancavelica, Ascensión, Lircay | ~0.35 M | Danza de Tijeras (UNESCO), cultura andina y ferias artesanales | **6** | 1.5 % |
| 25 | `19` | **Pasco** | Sierra/Selva Centro | Cerro de Pasco, Oxapampa, Villa Rica | ~0.27 M | Selva central (Oxapampa/Selvámonos-referente de entorno), café y folklore | **6** | 1.5 % |
| 26 | `17` | **Madre de Dios** | Selva Sur | Puerto Maldonado (Tambopata) | ~0.19 M | Ecoturismo, festivales amazónicos y cultura comunitaria | **6** | 1.5 % |
| **TOTAL** | **25 reg.** | **Todo el Perú (26 unidades)** | **Costa / Sierra / Selva** | **>85 ciudades y distritos** | **~34.1 M** | **Cobertura 100 % nacional** | **400** | **100 %** |

*Nota de preservación:* Estos **400 eventos demostrativos** se suman a los **20 eventos base existentes** en `frontend/src/data/events.ts`, conformando un catálogo demostrativo nacional de **420 eventos** sin eliminar ni sobrescribir los registros originales.

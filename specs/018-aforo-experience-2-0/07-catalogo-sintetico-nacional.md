# 07 — Estrategia Reproducible del Catálogo Sintético Nacional (400 Eventos)

**Feature:** `specs/018-aforo-experience-2-0/`  
**Objetivo:** Definir un generador determinista y verificable que produzca exactamente **400 eventos demostrativos adicionales** preservando los 20 eventos actuales, compatible tanto con el modo `[DEMO / SIMULADO]` del frontend como con un futuro *seeder* de PostgreSQL 16 en `backend/`.

---

## 1. Principios de Generación y Honestidad Técnica

1. **Preservación total del catálogo base**: los 20 eventos actuales (`AFR-DEMO-26-01` .. `AFR-DEMO-26-20`) permanecen intactos; los 400 nuevos reciben códigos correlativos diferenciados (`AFR-NAC-001` .. `AFR-NAC-400`) y bandera explícita `isSyntheticDemo: true` / `demoLabel: "Evento demostrativo — Sin venta oficial"`.
2. **Cero falsificación de cartelera real**:
   - **Prohibido** inventar fechas reales de giras o atribuir actuaciones ficticias a artistas reales vivos/existentes como si fueran conciertos confirmados.
   - Todos los artistas, elencos y agrupaciones de los 400 nuevos eventos deben ser **entidades ficticias culturalmente verosímiles** o **títulos de ciclo/festival demostrativo** (ej. *"Ensamble Sol de Piura"*, *"Colectivo Sillar Eléctrico"*, *"Orquesta Brisa del Amazonas"*, *"Compañía Teatral Patio de Huamanga"*).
3. **Reproducibilidad determinista (Seeded PRNG)**:
   - Un generador puro con semilla fija (ej. `SEED = 20260400`) produce siempre los mismos 400 IDs, slugs, títulos, recintos, coordenadas y precios en cualquier máquina o entorno CI, garantizando pruebas automatizadas estables.
4. **Fechas futuras relativas a la ejecución**:
   - Ninguna fecha debe quedar vencida con el paso de los meses. Cada evento almacena un `dayOffset` determinista (rango `+2` a `+180` días) y una hora local fija (`16:00` a `22:30`, zona horaria `America/Lima`, `-05:00`), calculando `startsAt = anchorDate + dayOffset` en tiempo de *seed* o inicialización de repositorio.
   - Distribución temporal sugerida: ~20 % próximos 14 días (*"Esta semana / Fin de semana"*), ~35 % días 15–60, ~45 % días 61–180 (temporada de festivales).

---

## 2. Taxonomía de Categorías y Géneros

Compatible al 100 % con `GenreId` existente en `frontend/src/data/events.ts`, ampliando subcategorías mediante `tags[]` y un atributo `eventType` (sin romper filtros actuales):

| `GenreId` Existente | Proporción en los 400 | Cantidad | `eventType` y Ejemplos Demostrativos |
| :--- | :---: | :-: | :--- |
| `cultura` | 20 % | 80 | Teatro regional, danza folklórica, festividades culturales, cine al aire libre, retablos y arte comunitario |
| `cumbia-chicha` | 18 % | 72 | Conciertos de cumbia norteña, amazónica, chicha andina y orquestas populares |
| `rock-indie` | 16 % | 64 | Bandas indie locales, rock alternativo, sesiones acústicas y circuitos universitarios |
| `festivales` | 14 % | 56 | Festivales gastronómicos-musicales, ferias culturales, vendimias y encuentros multiescenario |
| `fiestas` | 12 % | 48 | Salsa porteña (Callao), música afroperuana (Chincha/Lima), peñas criollas y tropical |
| `urbana` | 10 % | 40 | Hip-hop andino/urbano, freestyle regional, sesiones de rap y reggaetón |
| `electronica` | 10 % | 40 | Sesiones de electrónica orgánica/andina, clubs nocturnos, rooftops y sunsets costeros |
| **TOTAL** | **100 %** | **400** | **Incluye ~30 % de talento local emergente (`isLocalTalent: true`)** |

---

## 3. Modelos de Precio (PEN), Gratuidad y Capacidades

### 3.1. Eventos Gratuitos vs. de Pago
- **Eventos gratuitos con registro / aforo controlado (20 % = 80 eventos)**: `price = 0` (`"Ingreso libre con pase QR"`), orientados a festividades culturales, ferias regionales, teatro comunitario y ciclos de talento local. Valida que AFORO también soporta control de aforo sin cobro.
- **Eventos de pago (80 % = 320 eventos)**: 2 a 4 sectores por evento (`General`, `Preferencial`, `VIP` / `Palco` / `Mezzanine`), con precios realistas en soles (`PEN`) ajustados por tipo de recinto y mercado regional:
  - **Club / Teatro / Peña regional**: `S/ 25` – `S/ 85`
  - **Coliseo / Explanada regional / Feria**: `S/ 45` – `S/ 160`
  - **Estadio / Festival mayor (Lima, Arequipa, Cusco, Trujillo, Piura)**: `S/ 80` – `S/ 360`

### 3.2. Capacidades Referenciales
- **Micro-espacios / Centros Culturales / Clubs**: 120 – 450 personas.
- **Teatros / Auditorios / Plazas acotadas**: 500 – 1,800 personas.
- **Explanadas / Coliseos regionales**: 2,000 – 8,000 personas.
- **Estadios / Recintos de festival**: 10,000 – 35,000 personas.

---

## 4. Recintos, Coordenadas y Procedencia Geográfica

Para garantizar precisión cartográfica en **Escena Local** sin inventar ubicaciones falsas ni violar términos de uso de Google Maps:

1. **Catálogo curado de ~90–110 recintos y espacios culturales referenciales** distribuidos en las 26 unidades territoriales, clasificados en dos tipos explícitos:
   - `venueSource: "referential_public_space"` (espacios cívicos/culturales conocidos por ciudad con coordenadas centroidales verificables de distrito/plaza, claramente marcados como ubicación referencial DEMO).
   - `venueSource: "synthetic_venue"` (recintos ficticios con nombres claramente demostrativos como *"Explanada Cultural del Valle — DEMO"*, posicionados dentro del perímetro urbano real del distrito UBIGEO asignado).
2. **Estructura geográfica obligatoria por evento**:
   ```ts
   interface EventGeography {
     ubigeo: string;         // 6 dígitos INEI, ej. "050101" (Ayacucho)
     department: string;     // ej. "Ayacucho"
     province: string;       // ej. "Huamanga"
     district: string;       // ej. "Ayacucho"
     city: string;           // ej. "Ayacucho"
     metroArea?: 'lima-metropolitana' | 'lima-provincias' | 'callao';
     latitude: number;       // WGS84 (-18.35 a -0.03)
     longitude: number;      // WGS84 (-81.33 a -68.65)
     coordinateSource: 'ubigeo-centroid-offset' | 'curated-reference' | 'google-places';
   }
   ```
3. **Dispersión controlada de marcadores**: cuando varios eventos comparten ciudad sin recinto exacto distinto, aplicar un micro-offset determinista ($\pm 0.002^\circ$ a $\pm 0.008^\circ$ dentro del área urbana del distrito) para evitar superposición total antes del clustering.

---

## 5. Identidades Visuales Diferenciadas (`EventExperienceV1`)

Cada uno de los 400 eventos recibirá una configuración declarativa `EventExperienceV1` coherente con su género y región (cumpliendo el esquema seguro de [`04-arquitectura-escena-local-y-event-experience.md`](04-arquitectura-escena-local-y-event-experience.md) y [`SECURITY-AUDIT.md`](SECURITY-AUDIT.md)):

- **Plantillas distribuidas**:
  - `cinematic-stage` (30 %): conciertos mayores, rock/indie, electrónica.
  - `editorial-poster` (25 %): teatro, cultura, ciclos acústicos.
  - `festival-chronicle` (25 %): festivales, ferias, carnavales y fiestas regionales.
  - `underground-club` (20 %): electrónica nocturna, urbana, clubs y sesiones íntimas.
- **Paletas curadas con contraste WCAG AA pre-verificado**: 12 paletas regionales/musicales (ej. *Noche Limeña*, *Sillar Arequipeño*, *Retablo Ayacuchano*, *Selva Eléctrica*, *Altiplano Vivo*, *Costa Norte*).
- **Medios seguros**: reutilización de activos gráficos locales verificados (`frontend/public/media/` y arte SVG editorial generado por tema), sin URLs externas frágiles ni fotografías que representen falsamente a artistas reales.

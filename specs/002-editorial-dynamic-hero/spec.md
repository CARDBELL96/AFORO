# Especificación F1 — Hero editorial dinámico V1

**Rama**: `dev` · **Creada**: 2026-11-20 · **Estado**: alcance autorizado por el pedido Sprint F1 del usuario.

## Escenarios de usuario y pruebas

### US1 — Descubrir un evento destacado (P1)

Como visitante quiero reconocer el concierto destacado y consultar su ficha o entradas.

**Prueba independiente**: cargar Inicio con catálogo disponible y abrir las dos acciones del Hero.

1. Dado un destacado vigente, al abrir Inicio se muestran su nombre, imagen, fecha, ciudad, recinto y género.
2. Dados varios destacados, el próximo cronológicamente gana; el orden del catálogo no altera el resultado.
3. Al abrir ficha o entradas, el destino corresponde al mismo evento presentado.

### US2 — Mantener identidad y legibilidad (P1)

Como visitante reconozco AFORO y puedo leer el destacado desde móvil hasta escritorio.

**Prueba independiente**: revisar Inicio a 360, 768, 1024 y 1440 px, con teclado y movimiento reducido.

1. La paleta se relaciona con la portada y solo afecta al Hero.
2. El título fluye según su longitud sin recorte ni solapamiento con navegación o ticket.
3. Se conservan tipografía display/serif, CTA píldora, ticket flotante y franja de géneros.

### US3 — Consultar Inicio sin destacado (P2)

Como visitante sigo viendo el mensaje institucional cuando no hay destacado válido.

**Prueba independiente**: catálogo vacío, cargando, con error, sin destacados o con destacados vencidos.

1. Se muestra «LA NOCHE NO SE CUENTA. se vive.» con la imagen institucional y enlaces generales.
2. Un fallo de fotografía utiliza el respaldo existente sin eliminar los datos y acciones del evento.

### Casos límite

- Fechas inválidas, referencia temporal inválida, fin anterior al inicio y empates de fecha.
- Evento iniciado pero aún vigente según su fin efectivo; catálogo reordenado o congelado.
- Título largo, palabra larga, imagen remota fallida, error de catálogo y movimiento reducido.

## Requisitos

- **FR-001**: seleccionar un único evento marcado como destacado y vigente, determinísticamente, sin mutar el catálogo.
- **FR-002**: mostrar únicamente datos y fotografías existentes del evento elegido.
- **FR-003**: ofrecer ficha y entradas del evento mediante las rutas existentes.
- **FR-004**: aplicar una paleta editorial calibrada, restringida al Hero, manteniendo contraste y foco visibles.
- **FR-005**: conservar la composición editorial, el ticket y la franja musical; adaptar el título al contenido.
- **FR-006**: mostrar el Hero institucional si no existe destacado válido; usar el respaldo de fotografía existente.
- **FR-007**: preservar navegación, secciones inferiores, filtros, compra, fuentes globales y aplicaciones especializadas.
- **FR-008**: conservar identificación visible DEMO y respetar movimiento reducido.
- **FR-009**: dejar cambios locales sin commits, merges, pushes ni ramas adicionales.

### Entidades principales

- Evento del catálogo: identidad, nombre, fecha y fin, lugar, género, imagen y marca editorial.
- Paleta del Hero: acento, secundario, tinte ambiental y contraste del botón.

## Criterios de éxito

- **SC-001**: el mismo catálogo y reloj producen el mismo destacado para todas las permutaciones probadas.
- **SC-002**: ningún título, botón o ticket desborda o se solapa en los cuatro anchos solicitados.
- **SC-003**: acciones, imagen y metadatos corresponden al mismo evento; fallback accesible en los estados sin destacado.
- **SC-004**: combinaciones sólidas de texto y botón alcanzan contraste mínimo 4.5:1; texto grande, 3:1.
- **SC-005**: estilos protegidos y dimensiones internas de las secciones inferiores permanecen iguales en la comparación antes/después.
- **SC-006**: la suite oficial termina sin fallos y se documentan capturas y limitaciones reales.

## Supuestos y límites

- «Real» significa perteneciente al catálogo existente: todos sus conciertos siguen siendo DEMO, no eventos comerciales verificados.
- El modelo no expone estado de publicación ni prioridad numérica. Se consideran los eventos devueltos por el repositorio; no se inventan campos.
- Se respeta el reloj del store, actualmente fijado en 2026-10-20. No se cambia el comportamiento temporal de otras secciones.
- Solo `featured` puede ser TOP; no se promueve un evento ordinario si faltan destacados vigentes.
- Sin carrusel, extracción de píxeles, nuevas dependencias o cambios de backend. El alcance no incluye reparar los hallazgos generales de la auditoría UX/UI.

# Especificación F4 — Compra DEMO y AFORO Wallet

**Rama**: `dev` · **Creación**: 2026-11-21 · **Estado**: Autorizada por dirección para implementación integral.
**Origen**: pedido «Sprint F4 | Experiencia de compra y AFORO Wallet». Continúa F3.1 sin modificar catálogo ni mapas.

## Escenarios de usuario y pruebas

### US1 — Selección y compra (P1)
Como comprador quiero revisar mi carrito, introducir datos de demostración y confirmar un pago simulado para obtener mis entradas.
**Prueba independiente**: seleccionar dos sectores de dos eventos, recargar carrito y checkout, completar un pago aprobado; importes y cantidades permanecen coherentes.
1. Dado un carrito, al cambiar cantidades se actualizan subtotales; vaciarlo exige confirmación.
2. Al iniciar checkout comienza una sesión DEMO de diez minutos; recargar conserva su vencimiento.
3. Si cambia la selección o vence la sesión, no puede confirmarse y se regresa al carrito sin perder su contenido.
4. Un pago rechazado permite reintento; pendiente o procesando no emiten entradas.

### US2 — Confirmación única (P1)
Como comprador quiero conocer el resultado y disponer de un boleto por persona.
**Prueba independiente**: confirmar tres entradas, repetir confirmación y recargar; existen exactamente tres boletos únicos y un pedido.
1. Solo un pago aprobado permite emitir; cada boleto conserva su sector, importe unitario, titular y evento originales.
2. La confirmación muestra pedido, eventos, cantidades, total y enlaces a Wallet y cartelera.
3. La compra consume únicamente sus selecciones; se conservan incorporaciones ajenas al pedido.

### US3 — Billetera musical (P2)
Como asistente quiero consultar próximas entradas, historial y mi boleto con QR legible.
**Prueba independiente**: cargar un pase antiguo de un evento ausente, consultar su importe y título originales, descargarlo y eliminarlo únicamente tras confirmar.
1. Escritorio presenta listado y boleto; móvil permite listado, detalle, regreso y QR ampliado.
2. Los pases antiguos no se reasignan ni enlazan con eventos ausentes; los usados o vencidos aparecen en historial.
3. El QR contiene exclusivamente un identificador DEMO opaco, sin datos personales ni afirmación de validez real.

### Casos límite
Carrito vacío, sectores agotados, catálogo no cargado, datos corruptos, almacenamiento no disponible, cambio desde otra pestaña, doble clic, recarga durante procesamiento, vuelta atrás, rechazo/reintento, vencimiento durante pago, eliminación de todos los pases y consulta de pedido inexistente. Las incidencias no deben crear entradas ni borrar historia.

## Requisitos

- **FR-001**: conservar carrito persistente, límites existentes, fotos, fecha/ciudad/sector, importes, eliminación individual, estado vacío y confirmación para vaciado global; sin comisiones.
- **FR-002**: ofrecer ruta de checkout y validar nombre, contacto y asistentes; no solicitar información financiera real ni credenciales.
- **FR-003**: iniciar reserva exclusivamente al entrar formalmente en checkout, TTL configurable inicial 600 s, vencimiento absoluto persistido; expiración y cambio de selección invalidan la sesión sin renovar silenciosamente su plazo.
- **FR-004**: representar Tarjeta, Yape y Plin como DEMO y escenarios pendiente, procesando, aprobado, rechazado y expirado; sin conexiones a pasarelas.
- **FR-005**: impedir confirmaciones y emisiones duplicadas por doble clic, reintento o recarga; permitir recuperar una operación interrumpida sin emitir anticipadamente.
- **FR-006**: emitir un boleto individual único por unidad aprobada y conservar instantáneas históricas; consumir solo cantidades compradas.
- **FR-007**: retirar emisión directa desde carrito, taquilla y cualquier modal rápido accesible; seguir selección → carrito → checkout → confirmación → Wallet.
- **FR-008**: rediseñar Wallet con listado fotográfico y boleto premium, próximas/historial, estados legibles, créditos, titular, fecha, sector e identificador.
- **FR-009**: mostrar QR realmente decodificable, ampliable y con contraste; codificar únicamente identificador opaco DEMO, sin firma ni validez real.
- **FR-010**: permitir descargar boleto, consultar evento vigente, eliminar pase con confirmación y navegar por teclado/foco/Escape sin diálogos superpuestos.
- **FR-011**: preservar íntegros pases del catálogo anterior, sin reasignaciones, importes alterados ni enlaces inválidos; una billetera vaciada no debe repoblarse al recargar.
- **FR-012**: separar contratos y simulación de la presentación; persistencia centralizada, datos mínimos y ninguna autoridad sobre inventario, pagos o autenticidad.
- **FR-013**: mantener identidad editorial y ausencia de desbordamientos en 1440, 1024, 768, 390 y 360 px, preservando F1–F3.1 y las 51 pruebas anteriores.

### Entidades principales
Selección de carrito, sesión temporal, intento de pago DEMO, pedido e instantánea individual de boleto. Un pedido corresponde a una sesión y contiene varias unidades; cada unidad pertenece a un único boleto.

## Criterios de éxito

- **SC-001**: compra de una o varias entradas y eventos completada con total exacto, sin cargos extra; historial intacto tras recarga.
- **SC-002**: TTL recuperado sin ampliación, sesión inválida incapaz de emitir y cero duplicados al repetir confirmación.
- **SC-003**: QR de boleto nuevo y antiguo decodificado exactamente a su identificador opaco; ninguna información personal en su contenido.
- **SC-004**: escenarios y cinco anchos comprobados, sin overflow accidental ni modales simultáneos; evidencias antes/después.
- **SC-005**: todas las pruebas anteriores y nuevas pasan y la compilación finaliza correctamente; balance trazable de archivos y revisión local de evidencias.

## Supuestos y límites
Datos de comprador/asistentes ficticios; los datos de contacto se usan durante la sesión visual y no se guardan en el pedido. Se conservan los límites del carrito actual (8 por sector); el backend futuro deberá aplicar la cuota arquitectónica de 4 y las reglas autoritativas antes de integrar. No se altera ese diseño. La idempotencia local cubre el mismo navegador; no sustituye transacciones ni garantías distribuidas. Pases heredados sin fecha estructurada se archivan, conservando literalmente su fecha visible. Descarga local SVG autónoma con QR e información; no representa un PDF oficial.
## Refinamiento F4.1 — 2026-11-21

Autorización incremental de dirección, sin nuevo sprint funcional. Mantener boletos emitidos y contratos; proyección de etiquetas sin modificar datos. Compactar contenedor Wallet, mantener cabecera/pestañas accesibles, agrupar por concierto con selección individual, abreviar referencias y conservar QR/descarga/historial/borrado. Centralizar atribuciones en la sección existente y retirar la banda del Hero dejando enlace fuera del área fotográfica. Mantener avisos claros de propuestas ficticias, métodos simulados, ausencia de cobros/reservas y validez de ingreso. Verificar cinco anchos y regresiones F4; evidencias e informe en refinement/.

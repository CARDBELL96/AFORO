# Tareas

- [x] T001 Auditar y preparar criterios de aceptación y matriz inicial.
- [x] T002 Implementar esquema, puertos y reserva transaccional.
- [x] T003 Implementar pago simulado, outbox, firma, validación e identidad.
- [x] T004 Publicar contratos REST y conectar Web.
- [x] T005 Ejecutar Jest, cobertura, prueba HTTP y escalones k6. Los límites observados se registran por escenario.
- [x] T006 Preparar resultados y guion de exposición.

## Cierre de 05 y 06

- [x] T007 Auditar persistencia, planes e invariantes y aplicar optimización acotada de reserva.
- [x] T008 Integrar y comprobar Cache-Aside, TTL, invalidación, métricas y fallback real.
- [x] T009 Auditar SOLID y patrones, segregar CatalogReader y SectorLookup.
- [x] T010 Ejecutar Jest y Web, comprobar Swagger y flujo REST, medir catálogo A/B y repetir los seis escalones.
- [x] T011 Publicar matrices, gráficos, evidencia, resultados pendientes y guía en closure/.

## Revisión del contrato REST

- [x] T012 Auditar rutas, consumidores, puertos y errores (S2-API-01, S2-API-02).
- [x] T013 Publicar el contrato modular y compartir los puntos de entrada (S2-API-01, S2-API-02).
- [x] T014 Comprobar contrato, permisos, ejemplos, compatibilidad y flujo real (S2-API-02, S2-API-03).
- [x] T015 Registrar matriz, limitaciones y evidencias nuevas (S2-API-03).

- Decisión histórica descartada el 2026-12-02. La tarea de Culqi TEST se sustituyó por Checkout Pro Sandbox.

## Integración de Mercado Pago TEST

- [x] Sustituir la selección de Culqi por Checkout Pro Sandbox y preparar validación local de la orden acreditada.
- [ ] Implementar el puerto de Checkout Pro, el adaptador Orders API y el registro persistente de intentos.
- [ ] Conectar webhook autenticado, conciliación y confirmación transaccional con el outbox existente.
- [ ] Validar Checkout Pro con vendedor y comprador de prueba, pagos acreditados y rechazados, reintentos y regresión del flujo simulado.

Evidencia local del 2026-12-02. Jest compiló API Core y registró 20 pruebas aprobadas, incluidas las 10 del validador Sandbox, y 15 omitidas. La verificación de Web aprobó 75 pruebas, tipos, compilación y metadatos. La validación contra Mercado Pago queda pendiente.

## Checkout Pro Orders Sandbox

- [x] Integrar los puertos y adaptadores de Orders Sandbox, la migración 013, el webhook firmado y la consulta autenticada de estado.
- [x] Integrar retorno de Checkout al flujo de compra y preservación del flujo simulado.
- [x] Verificar localmente contratos, firma, acreditación idempotente, Wallet y Access con proveedor controlado. API Core: 38 pruebas aprobadas de 38, con PostgreSQL y Redis locales, cobertura de líneas 84,13 %. Web: 75 pruebas aprobadas de 75 y build correcto.
- [x] Validar las credenciales protegidas y acreditar una compra en Checkout Pro Sandbox (2026-12-02). El API confirmó vendedor de prueba de Perú. El adaptador creó la orden `ORDTST` en PEN con HTTP 201, rechazó la acreditación inicial de la orden impaga y aceptó la orden tras completar el pago en el navegador con tarjeta oficial de prueba. No se usó una tarjeta real. Esta prueba externa se ejecutó de forma aislada del inventario de AFORO.
- [ ] Confirmar una entrega externa firmada y el recorrido completo con una reserva AFORO. El webhook público actual devuelve HTTP 404. Firma, idempotencia, emisión, Wallet y validación con rechazo del segundo ingreso se verificaron localmente mediante un proveedor controlado. El navegador sin interfaz recibió HTTP 403 del checkout, mientras que Chrome en modo incógnito con interfaz mostró y acreditó el pago.
- [ ] Publicar y verificar la revisión tras superar la prueba externa.

## Fortalecimiento de cobertura (2026-12-03)

- [x] Medir línea base con PostgreSQL y Redis en Compose y migraciones aplicadas.
- [x] Extender controles de Identity, Studio, Payments, Tickets y Access.
- [x] Configurar source maps, reportes HTML/JSON/LCOV y cobertura de clientes.
- [x] Ejecutar comprobaciones de API Core, Web, Studio y Access en local y registrar métricas.
- [x] Extender el workflow existente. La ejecución remota queda pendiente de un evento autorizado.
- [x] Verificar en Chrome el recorrido autenticado con QR virtual, rechazo del duplicado y cierre de sesión.
- Evidencia y comandos de reproducción en [Cobertura de software](closure/COBERTURA.md).

## Reportes para exposición

- [x] Reutilizar Node Test y Jest y presentar resultados por archivo en HTML.
- [x] Ejecutar migraciones y recuperar 16 casos de integración con PostgreSQL y Redis en el proyecto Compose aislado de exposición.
- [x] Regenerar HTML, JSON y LCOV de API Core y conservar la base de comparación.
- [x] Preparar Playwright en modo visual, con capturas enmascaradas y evidencias privadas de diagnóstico.
- [x] Incorporar el índice y los artefactos al workflow existente. Ejecución remota pendiente.
- [ ] Verificar acreditación y webhook externos de Mercado Pago mediante Playwright. La prueba local de Orders Sandbox usa un transporte controlado.
- Comandos, resultados y limitaciones en [Demostración de pruebas](closure/EXPOSICION-PRUEBAS.md).
- [x] Acreditar los dos recorridos locales de Playwright (tarjeta y Yape) y verificar el HTML del portal.

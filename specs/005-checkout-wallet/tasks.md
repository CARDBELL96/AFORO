# Tareas F4

## Fase 1 — Especificación y preparación
- [x] T001 Revisar estado local, preservar huellas y capturar Wallet anterior en evidence/ (FR-011/013).
- [x] T002 Crear spec, plan, investigación, modelo, contratos y análisis de cobertura (FR-001–013).

## Fase 2 — Lógica DEMO
- [x] T003 Escribir pruebas de carrito/importes/sesiones/pagos/idempotencia/emisión e historial en lib/commerce/*.test.ts (FR-001–006/011).
- [x] T004 Implementar contratos, sesión absoluta, selección y adaptador persistente recuperable en lib/commerce/ (FR-002–006/012).
- [x] T005 Implementar QR legible y prueba de decodificación independiente, descarga y clasificación histórica (FR-008–011).

## Fase 3 — Flujo de compra
- [x] T006 Integrar persistencia/reconciliación en lib/store.tsx preservando sincronización y pases antiguos (FR-005/006/011/012).
- [x] T007 Refinar CartDrawer.tsx y retirar emisión directa de TicketPicker/EventQuickModal (FR-001/007).
- [x] T008 Crear Checkout.tsx y rutas en router/App; formulario, TTL y escenarios responsive (FR-002–005/013).
- [x] T009 Crear Confirmation.tsx con recibo recuperable y acciones útiles (FR-005/006).

## Fase 4 — Wallet y calidad
- [x] T010 Rediseñar TicketsModal.tsx/DigitalTicket.tsx, fotos/créditos, historial, QR ampliado, descarga y confirmación de borrado (FR-008–011/013).
- [x] T011 Refinar commerce.css y fuente únicamente si existe recurso legítimo localizado; revisar cinco anchos (FR-013).
- [x] T012 Ejecutar npm run check y escenarios de navegador, inspeccionar capturas, verificar conservación y convergencia, entregar evidence/index.html y validation.md (SC-001–005).

Dependencias: T001→T002→T003→T004→T005→T006→T007→T008→T009→T010→T011→T012. Sin operaciones Git de publicación. Los archivos compartidos se editan secuencialmente.



## Refinamiento F4.1
- [x] T013 Pulir contenedor y agrupación Wallet, referencias abreviadas y textos de presentación; conservar boletos/QR, consolidar accesos a créditos, verificar cinco anchos y suite, entregar refinement/index.html e informe breve.


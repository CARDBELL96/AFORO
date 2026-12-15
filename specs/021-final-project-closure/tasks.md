# Tareas 021

- [x] T01 Recuperar línea de base, constitución, decisiones y trazabilidad de 019 y 020. C01–C04.
- [x] T02 Ejecutar las suites, cobertura API y compilaciones locales. C05.
- [x] T03 Ejecutar compra simulada por tarjeta y Yape con Wallet, Studio y Access. C06.
- [x] T04 Incorporar carga diferida de editor y biblioteca de recintos. C08.
- [x] T05 Restaurar respaldo PostgreSQL sintético en base aislada y comparar invariantes. C09.
- [x] T06 Comprobar HTTP público, TLS, cabeceras CDN y CORS de Studio. C10.
- [x] T07 Consolidar resultados de Redis y carga y conservar umbrales de 019. C11, C13.
- [x] T08 Añadir validación de imagen a CI y construirla localmente. C12.
- [x] T09 Completar referencia de arquitectura, matriz y guía de sustentación. C02, C03, C14–C16.
- [x] T10 Ajustar configuración de Gemini y verificar cuotas, validación y fallos mediante pruebas controladas. C17.
- [ ] T11 Completar requisitos y OpenAPI exhaustivo y ejecutar cobertura E2E de los escenarios pendientes. C01–C03, C06.
- [ ] T12 Obtener evidencia visual integral y aprobación artística de 018. C07.
- [ ] T13 Validar límites remotos, ciclo TLS, Upstash, workflow remoto y rollback tras autorización. C08–C12.
- [ ] T14 Repetir carga mixta Web/Studio/Access, diagnosticar saturación superior a 500 VU y verificar nuevas corridas contra los mismos umbrales. C13.
- [ ] T15 Ejecutar los cuatro contratos con Gemini real cuando se habiliten credencial y modelo autorizados. C17.

T05–T08 conservan [CORS](evidence/cors.json), [lectura Azure](evidence/azure.json), [verificación de imagen](evidence/docker-runtime.txt) y [auditoría de dependencias](evidence/npm-audit.json).

T02 y T03 se repitieron con npm run demo:tests en aforo-exhibition-021. Ver [resultado](evidence/demo-tests-clean.txt), [portal](../../test-results/report/index.html) y [capturas Playwright](../../test-results/e2e/index.html).

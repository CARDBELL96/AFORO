# Autenticación contextual y continuidad de compra

**AFORO Web · Fase 008 · 2 de diciembre de 2026 · Rama `dev`**

La exploración y la selección visual siguen siendo públicas. En Web conectado, Agregar al carrito, Reservar, Continuar con la compra y Wallet requieren una cuenta FAN verificada. El perfil requiere sesión y Mis compras agrupa por pedido los boletos emitidos que devuelve Core.

El diálogo nativo preserva la ficha o el carrito y comparte los formularios de Identity. La intención vive en memoria de la pestaña con acción, evento, sector, cantidad y precio observado. Cancelarla preserva la selección visual y descarta la operación. La sesión se recupera desde Core al recargar. El registro exige aceptación de términos y privacidad en el formulario, con los campos del contrato vigente.

## Flujo de revalidación

```mermaid
sequenceDiagram
    actor Comprador
    participant Web as AFORO Web
    participant Identity
    participant Reservations
    participant PostgreSQL
    Comprador->>Web: Agregar, reservar o comprar
    opt Falta sesión FAN verificada
        Web->>Identity: Autenticar y verificar correo
        Identity->>PostgreSQL: Cuenta y sesión
    end
    Web->>Reservations: Cotizar selección
    Reservations->>PostgreSQL: Leer precio, aforo y cuota
    opt Cambió el precio
        Web->>Comprador: Confirmar importe vigente
    end
    opt Reserva formal
        Web->>Reservations: Hold idempotente con precio esperado
        Reservations->>PostgreSQL: Validar y retener cupos
    end
```

`POST /api/v1/reservations/quote` consulta PostgreSQL sin retener cupos. Usa el precio de Catalog y comprueba aforo y cuota vigentes, descontando las reservas vencidas del cálculo. El hold conserva la comprobación transaccional y acepta opcionalmente `expectedUnitCents`. Un cambio de precio anterior al hold devuelve 409 con `PRICE_CHANGED`. Una repetición con la misma clave recupera la reserva original y su precio registrado. El checkout conectado admite un sector y hasta cuatro entradas por operación.

## Seguridad verificada

| Control | Evidencia |
| --- | --- |
| Credenciales, hash Argon2id y alta exclusivamente FAN | `backend/tests/identity.test.cjs` verifica persistencia, rechazo de credenciales y asignación del rol. |
| Respuestas genéricas y límites persistentes | Jest comprueba respuestas de registro y recuperación, 429 y agotamiento de intentos OTP. |
| Sesión y cierre | Cookie HttpOnly, SameSite=Lax y Secure en producción. Se verifica rotación y rechazo de sesión después del cierre con Jest y Chrome. |
| Origen y registros | `backend/tests/readiness.test.cjs` verifica el rechazo de mutaciones sin Origin, origen ajeno y ausencia de cookie en los registros de Core. Los registros de HTTP contienen evento, identificador, duración y estado. |
| Autorización comercial | Core exige rol FAN y correo verificado para cotizar, reservar, pagar y consultar Wallet. Studio y Access conservan sus permisos. |

## Reproducción

Desde la raíz, configura `DATABASE_URL` para una base PostgreSQL local descartable cuyo nombre termine en `_test`. Configura `REDIS_URL` de laboratorio para incluir la prueba de integración con Redis. El navegador utiliza Chrome local y el escenario crea un esquema y un evento académico de ensayo.

```powershell
npm run check
npm --prefix backend test
npm --prefix studio test
npm --prefix studio run build
npm run check:access
$env:AFORO_BROWSER_CONTINUITY='1'
$env:AFORO_BROWSER_EVIDENCE=(Join-Path (Get-Location) 'specs/008-identity-authentication/continuity/evidence')
node specs/009-studio-integration/browser-smoke.cjs
```

La [evidencia de Chrome](evidence/browser.json) registra las comprobaciones del recorrido. El QR de ensayo se enmascara en las capturas de Wallet y el mismo boleto emitido en Web se usa para verificar el ingreso en Access y el rechazo de un segundo ingreso.

## Resultados locales

| Verificación | Resultado |
| --- | --- |
| Web, `npm run check` | 71/71. Tipos, build y metadatos aprobados. |
| API Core, `npm --prefix backend test` con PostgreSQL y Redis | 25/25 en 7 suites. Cobertura global de 84,06 % de sentencias y 83,94 % de líneas. OpenAPI y Swagger incluidos. |
| Studio, prueba y build | 29/29 y compilación correcta. |
| Access, `npm run check:access` | 4/4. Tipos y build aprobados. |
| Chrome, 1440 y 390 px | Registro, recuperación visible, verificación, foco, cancelación, sesión persistente y revocada, historial, Wallet, aforo agotado y precio cambiado. Rechazar el precio dejó el inventario intacto. Aceptarlo creó una única reserva al nuevo importe. Access admitió el boleto de Web y rechazó el segundo ingreso. |

## Archivos afectados

- Web. `App.tsx`, `Account.tsx`, `CoreCheckout.tsx`, `Chrome.tsx`, `CartDrawer.tsx`, `TicketPicker.tsx`, `EventQuickModal.tsx`, `store.tsx`, `session.tsx`, `context.ts`, `account.css` y `chrome.css`. Se crearon `AccountDialog.tsx`, `PurchaseHistory.tsx` y `selection.ts`.
- API Core. `core.ts`, `http.ts`, `http-contract.ts`, `openapi.ts`, la fachada y el adaptador PostgreSQL de Reservations. La funcionalidad usa las tablas e índices existentes.
- Pruebas. `backend/tests/identity.test.cjs`, `backend/tests/openapi.test.cjs`, `frontend/src/lib/store.test.ts`, escenario de navegador de 009 y nuevo escenario de continuidad.
- Spec Kit. `spec.md`, `plan.md`, `tasks.md`, `quickstart.md` e informe de la fase 008. Se conservaron las evidencias históricas, las rutas dedicadas de Identity y el código de Studio y Access.

## Alcance de la evidencia

La aceptación de términos se comprueba en Web. La intención conserva el contexto durante el diálogo en la misma pestaña. El laboratorio usa correo de prueba, pago simulado y admisión manual. Quedan sin verificación la entrega real con Resend, la cámara física y una auditoría completa WCAG 2.2 AA.

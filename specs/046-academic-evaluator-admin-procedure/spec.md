# Fase 046 — Procedimiento Operativo de Cuenta Temporal Administrador Plus para Evaluación Académica

**Fecha**: 16 de diciembre de 2026  
**Alcance**: Documentación operativa en Spec Kit (sin modificaciones de código funcional, sin scripts adicionales y sin credenciales ni datos personales sensibles).

---

## 1. Propósito

Documentar el procedimiento oficial, auditable y reversible para aprovisionar, promover y revocar una cuenta temporal de **Administrador Plus** (`SUPER_ADMIN`) destinada exclusivamente a la evaluación académica de AFORO, reutilizando íntegramente los controles existentes en **AFORO Studio (`https://studio.aforo.tech`)** y **API Core (`Organizations`)**.

## 2. Requisitos de Seguridad y Gobernanza

- **Independencia de cuentas**: la cuenta de evaluación debe ser independiente de la cuenta personal del administrador principal.
- **Organización exclusiva**: las pruebas de gestión de eventos y recintos deben aislarse en una organización creada exclusivamente para la evaluación académica.
- **Contraseña temporal y rotación obligatoria**: se utiliza la generación criptográfica temporal de `Organizations.createManagedAccount` (vigencia 24 h) con `must_change_password = true` en el primer acceso.
- **Cero exposición de secretos**: el correo del evaluador y la contraseña temporal se gestionan únicamente de forma local/directa por el propietario y **nunca** se registran en Spec Kit, commits ni logs.
- **Auditoría y revocación completa**: todas las acciones (`grantAdmin`, `revokeAdmin`, `revokeSessions`, `suspendAccount`, `deleteManagedAccount`, `deleteOrganization`) quedan trazadas en `identity_global_audit`.

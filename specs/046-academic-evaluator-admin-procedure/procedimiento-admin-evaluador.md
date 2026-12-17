# Procedimiento Operativo — Aprovisionamiento, Promoción y Revocación de Administrador Plus Temporal (Evaluación Académica)

**Aplicación**: AFORO Studio — Consola Administrador Plus (`https://studio.aforo.tech`)  
**Alcance**: Uso exclusivo para evaluación académica. No registrar correos reales ni contraseñas temporales en Git ni en Spec Kit.

---

## 1. Aprovisionamiento de organización exclusiva y cuenta base

1. Iniciar sesión en `https://studio.aforo.tech` con tu cuenta personal de **Administrador Plus**.
2. **Crear organización exclusiva**:
   - En la sección **Organizaciones**, crear una organización dedicada únicamente a las pruebas académicas (por ejemplo: `Evaluación Académica — AFORO`).
3. **Crear cuenta temporal independiente**:
   - Ir a **Cuentas Studio** (`studioAccounts`) y abrir el formulario **Crear cuenta**.
   - Ingresar el nombre del evaluador, su correo electrónico, asignar la organización exclusiva recién creada y seleccionar el rol **Organizador Studio** con **activación administrativa** habilitada.
   - El sistema genera una **contraseña temporal criptográfica** (válida por 24 horas) y marca `must_change_password = true`.
   - Copiar y entregar las credenciales únicamente por un canal privado y directo (nunca en el repositorio).

---

## 2. Promoción a Administrador Plus (`grantAdmin`)

- **Ubicación exacta del control en la interfaz** (`apps/studio/src/pages/AdminOverview.tsx`, líneas 1833–1853):
  1. Ir a **Administrador Plus** ➔ sección **Cuentas Studio** (`studioAccounts`).
  2. Ubicar la fila correspondiente a la cuenta recién creada y abrir su **menú de acciones (`⋯`)**.
  3. Hacer clic en **`Conceder Admin Plus`** (ícono de escudo) y confirmar en el diálogo **«Conceder Administrador Plus»** pulsando **`Conceder privilegio`**.
- **Condición de visibilidad importante**:
  - El control **`Conceder Admin Plus`** se muestra únicamente cuando la cuenta cumple `section === 'studioAccounts' && acc.verified && !acc.suspended` (cuenta verificada y activa).
  - Si la cuenta se creó con activación administrativa (`verified: false` hasta completar verificación/primer acceso), el evaluador debe completar primero su verificación / cambio obligatorio de contraseña temporal, o bien verificar la cuenta antes de aplicar **`Conceder Admin Plus`**.
- **Auditoría**: la acción ejecuta `grantAdmin` en `identity_global_administrators` y registra el evento en `identity_global_audit` con tu cuenta personal como `actor_id`.

---

## 3. Procedimiento de Revocación Posterior (al concluir la evaluación)

Ejecutar los siguientes pasos desde tu cuenta personal de **Administrador Plus** en `https://studio.aforo.tech`:

1. **Retirar privilegios globales (`revokeAdmin`)**:
   - En **Cuentas Studio** ➔ menú de acciones (`⋯`) de la cuenta temporal ➔ **`Retirar Admin Plus`** ➔ confirmar **`Retirar privilegio`**.
   - *(El backend garantiza que nunca se quede la plataforma sin al menos un Administrador Plus activo).*
2. **Cerrar sesiones activas (`revokeSessions`)**:
   - En el mismo menú (`⋯`) ➔ **`Revocar sesiones`** ➔ confirmar.
3. **Suspender o eliminar la cuenta temporal (`suspendAccount` / `deleteManagedAccount`)**:
   - Seleccionar **`Suspender cuenta`** para conservar trazabilidad histórica en auditoría, o eliminarla si ya no se requiere.
4. **Eliminar la organización exclusiva de evaluación (`deleteOrganization`)**:
   - En **Organizaciones**, revisar el impacto (`organizationImpact`) y eliminar la organización exclusiva de pruebas académicas.
5. **Confirmar trazabilidad**:
   - Verificar en la pestaña de **Auditoría** que quedaron registrados el otorgamiento (`grantAdmin`), el retiro (`revokeAdmin`) y la revocación de sesiones (`revokeSessions`).

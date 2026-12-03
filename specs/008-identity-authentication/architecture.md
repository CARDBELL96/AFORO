# Identidad y persistencia

```mermaid
flowchart LR
    Web["AFORO Web · cuenta y checkout"] --> HTTP["Adaptador HTTP · sesión y permisos"]
    HTTP --> Identity["Identity · Accounts"]
    HTTP --> Reservations["Reservations · reserva transaccional"]
    HTTP --> Payments["Payments · pago simulado"]
    HTTP --> Wallet["Tickets · Wallet del comprador"]
    Identity --> Repo["IdentityRepository"]
    Identity --> Crypto["IdentityCrypto"]
    Identity --> Mail["IdentityMail"]
    Repo --> PG[("PostgreSQL")]
    Crypto --> Argon["Argon2id y HMAC"]
    Mail --> Resend["Resend o buzón de laboratorio"]
    Payments --> Wallet
    Wallet --> PG
```

| Tabla | Propiedad y comportamiento |
|---|---|
| `identity_users` | Correo normalizado único, Argon2id, rol y fecha de verificación. El registro solo asigna FAN. |
| `identity_sessions` | Huella HMAC, dueño y expiración. Cookie opaca con HttpOnly, SameSite=Lax y Secure en producción. Renovar rota el token y reinicia su plazo de 7 días. |
| `identity_challenges` | Una fila por usuario y finalidad. OTP con HMAC ligada al usuario. Enlace aleatorio de 256 bits con HMAC. Bloqueo de usuario serializa emisión y consumo. |
| `identity_limits` | Contadores PostgreSQL de ventana fija, con claves HMAC por operación y origen o cuenta. Redis queda fuera de las decisiones de Identity. |
| `identity_audit` | Eventos de registro, inicio, renovación, verificación, solicitud de recuperación, restablecimiento y salida. Guarda identificador interno, acción y fecha. |
| `ticket_wallet_entries` | Proyección de Tickets que registra dueño y precio en la misma transacción de emisión. El QR se devuelve a la cuenta autenticada. Los pases históricos del modo DEMO se conservan en su flujo. |

El comprador persistente usa el UUID de la cuenta en los contratos existentes. Reservations conserva los bloqueos, la validación del precio y el plazo de 600 s. La cookie autoriza las llamadas y nunca se entrega al código Web. Los QR del modo persistente se conservan en el servidor y se consultan al abrir Wallet. Los guardados siguen siendo locales al navegador. Ocultar un boleto de cuenta solo afecta la vista de la sesión Web.

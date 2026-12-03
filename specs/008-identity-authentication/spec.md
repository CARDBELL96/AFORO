# Fase 008 · Identidad y autenticación

26 de noviembre de 2026 · Rama dev.

- I01. Registro y cuenta FAN persistente. Inicio, renovación, salida y perfil mediante sesión revocable. Inicio y catálogo públicos.
- I02. OTP de seis dígitos, 10 minutos, cinco intentos, reenvío tras 60 segundos. El consumo exige sesión de la misma cuenta. Recuperación con enlace de un solo uso de 15 minutos y revocación de sesiones.
- I03. Solicitar cuenta al guardar, abrir Wallet o reservar. Conservar la selección y volver a validar catálogo, precio y aforo en la operación de reserva. Solo cuentas verificadas pueden reservar y pagar.
- I04. Migración aditiva, Argon2id, límites persistentes, auditoría mínima, correo por puerto y modo académico explícito.
- I05. Documentar y probar HTTP, OpenAPI, navegador y compatibilidad transaccional. Conservar evidencias 006 y configuración 007.

## Refinamiento de la cuenta

- I06. Las pantallas de credenciales usan cabecera propia, navegación de retorno segura, fotografía editorial acreditada y formularios con foco, autocompletado y validación accesibles. El perfil conserva la navegación comercial.
- I07. El programa de verificación distingue proceso antiguo, Identity deshabilitado y petición inválida. El proxy de desarrollo apunta al puerto configurado y el flujo de registro se comprueba sobre PostgreSQL y buzón local.

## Autenticación contextual y continuidad de compra · 2026-12-02

- I08. En Web conectado, la exploración permanece pública. Agregar entradas, reservar, comprar, abrir Wallet y consultar datos privados requieren sesión FAN verificada cuando la operación lo exige. El panel se abre sobre el contexto de origen y permite registro, inicio de sesión, verificación y recuperación con Identity existente.
- I09. La intención temporal conserva acción, evento, sector (tipo de entrada), cantidad y precio observado. Cancelarla conserva la selección visual sin afectar inventario. Al completar la sesión se revalida con Core. Un cambio de precio exige confirmación, y un cambio de aforo o cuota incompatible exige revisar la selección.
- I10. El encabezado muestra el contador de carrito y los accesos de invitado o de cuenta. Mis compras agrupa los pedidos representados por los boletos de Core. El logout revoca la sesión.
- I11. El registro presenta una aceptación obligatoria de términos y privacidad en Web. El contrato de registro conserva los campos vigentes. La consulta previa de Reservations es de solo lectura. La reserva formal mantiene el TTL, el aforo y la cuota transaccionales y acepta opcionalmente el precio esperado.

## Perfil persistente

Studio y Access pueden guardar el nombre y el teléfono internacional opcional de la cuenta autenticada. Roles, correo y membresías quedan fuera de esta operación. El cambio de contraseña exige la contraseña actual y revoca todas las sesiones y el enlace pendiente de restablecimiento.

## Identidad y operación de equipos

El perfil de cuenta admite fotografía privada JPEG de hasta 48 KB. Solo la sesión propietaria puede modificarla. Omitir el atributo conserva la fotografía y enviarlo como nulo la retira.

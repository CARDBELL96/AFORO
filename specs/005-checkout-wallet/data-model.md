# Modelo de datos F4

- CartLine reutilizado: eventId, tierId, qty (1..8 legado).
- CheckoutSession: id, fingerprint de líneas+precios, createdAt, expiresAt, estado activo/expirado/invalidado, instantáneas de líneas.
- PurchaseLine: datos históricos evento/sector, fotografía/créditos, startsAt, unitPriceCents y cantidad; no referencias mutables para el recibo.
- PaymentAttempt: id, sessionId, método card/yape/plin, estado pending/processing/approved/rejected/expired, escenario y readyAt absoluto. No datos bancarios.
- DemoOrder: id único por sesión, líneas, totalCents, createdAt y boletos individuales. Un boleto = una unidad y precio unitario.
- WalletTicket: extiende DemoUserTicket sin cambiar campos anteriores; añade opcionales orderId, startsAt, image, imageCredit y demoToken. No modificar importes/títulos previos. QR heredado deriva un identificador opaco determinista del identificador histórico sin incluir datos personales.
- Persistencia CommerceDocument v1: sesión, intento y lista de pedidos; el recibo y sus boletos se escriben juntos. Una reconciliación idempotente agrega por ticketId y consume solo las cantidades completadas. Marcas de pedido aplicado permiten recuperar una recarga sin volver a consumir el carrito.

Transición: sesión activa → pago pending/processing → approved (pedido único) o rejected (reintento dentro del mismo TTL). TTL vencido domina cualquier transición pendiente. Cambio de fingerprint invalida; reintento no amplía expiresAt. Estado processing recuperado exige continuar/rechazar; nunca emite por montaje.

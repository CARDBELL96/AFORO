import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useStore } from '../lib/store';
import { resolveLines } from '../lib/cart';
import { formatPrice, formatLongDate, formatTime } from '../lib/format';
import { publicLabel } from '../lib/presentation';
import { coreRequest, CoreError, identityEnabled } from '../lib/commerce/core-client';
import { canOperateAsBuyer, useSession } from '../lib/identity/session';
import { confirmSelection } from '../lib/commerce/selection';
import {
  digitsOnly,
  EMPTY_PAYMENT_DRAFT,
  formatCardExpiry,
  formatCardNumber,
  hasValidationErrors,
  validateSimulatedPayment,
  type SimulatedMethod,
  type SimulatedPaymentDraft,
  type ValidationErrors,
} from '../lib/commerce/simulated-payment';
import { Photo, PhotoCredit } from '../components/Photo';
import './CoreCheckout.css';

interface Hold { id: string; unitCents: number; expiresAt: string; status: string; }
interface Result { order: { id: string; totalCents: number }; tickets: { id: string; token: string }[]; }
interface LocalAttempt { selection: string; holdKey: string; paymentKey: string; method?: SimulatedMethod; expectedUnitCents?: number; }
interface SandboxReturn { buyerId: string; reservationId: string; eventId: string; sectorId: string; }
const sessionKey = 'aforo.core.session';
const attemptKey = 'aforo.core.checkout';
const sandboxKey = 'aforo.core.checkout.mercado-pago';

function loadAttempt(): LocalAttempt | null {
  try { return JSON.parse(sessionStorage.getItem(attemptKey) ?? 'null'); } catch { return null; }
}

const methodMeta: { id: SimulatedMethod; title: string; subtitle: string; icon: ReactNode }[] = [
  {
    id: 'card',
    title: 'Tarjeta',
    subtitle: 'Crédito o débito ficticia',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>,
  },
  {
    id: 'yape',
    title: 'Yape',
    subtitle: 'Celular + código (demo)',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 18h.01"/></svg>,
  },
  {
    id: 'plin',
    title: 'Plin',
    subtitle: 'Celular + código (demo)',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
  },
];

export function CoreCheckout() {
  const auth = useSession();
  const prompted = useRef(false);
  const blocked = identityEnabled && !canOperateAsBuyer(auth.profile);
  const { requireAccount } = auth;
  useEffect(() => {
    if (blocked && !auth.loading && !prompted.current) {
      prompted.current = true;
      requireAccount(undefined, true, 'registro');
    }
    if (!blocked) prompted.current = false;
  }, [blocked, auth.loading, requireAccount]);
  if (blocked) return <div className="commerce-page checkout">
    <div className="commerce-heading"><h1>Continúa con tu compra.</h1></div>
    {auth.loading ? <p role="status">Comprobando sesión…</p> : <button className="btn btn--accent"
      onClick={() => requireAccount(undefined, true)}>Acceder a mi cuenta</button>}
  </div>;
  return <CheckoutSession key={auth.profile?.id ?? 'demo'} />;
}

function CheckoutSession() {
  const auth = useSession();
  const { lines, events, eventsState, setCartOpen, removeFromCart, addDemoTicket, setTicketsOpen, checkoutIntent, clearCheckoutIntent, cartUnitCents } = useStore();
  const selection = resolveLines(lines, events)[0];
  const eligible = lines.length === 1 && selection && selection.line.qty <= 4;
  const fingerprint = eligible ? JSON.stringify(identityEnabled ? [auth.profile?.id ?? null, selection.line] : selection.line) : '';
  const [attempt, setAttempt] = useState(loadAttempt);
  const [hold, setHold] = useState<Hold | null>(null);
  const [order, setOrder] = useState<Result | null>(null);
  const [draft, setDraft] = useState<SimulatedPaymentDraft>(() => ({
    ...EMPTY_PAYMENT_DRAFT,
    cardHolder: auth.profile?.name ?? '',
  }));
  const [fieldErrors, setFieldErrors] = useState<ValidationErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [sandboxEnabled, setSandboxEnabled] = useState(false);
  const [sandboxReturn, setSandboxReturn] = useState<SandboxReturn | null>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(sandboxKey) ?? 'null') as SandboxReturn | null;
      return saved?.buyerId === auth.profile?.id ? saved : null;
    } catch { return null; }
  });
  const [sandboxStatus, setSandboxStatus] = useState('');
  const [sandboxPaid, setSandboxPaid] = useState(false);
  const guard = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!identityEnabled) return;
    let active = true;
    void coreRequest<{ enabled: boolean }>('/payments/mercado-pago').then(config => {
      if (active) setSandboxEnabled(config.enabled);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const activeAttempt = attempt?.selection === fingerprint ? attempt : null;

  function selectMethod(nextMethod: SimulatedMethod) {
    if (activeAttempt?.method || busy) return;
    setDraft(prev => ({ ...prev, method: nextMethod }));
    setFieldErrors({});
    setError('');
  }

  async function reserve(acceptedPrice?: number) {
    if (!eligible || guard.current) return;
    guard.current = true; setBusy(true); setError('');
    try {
      let token = identityEnabled ? null : sessionStorage.getItem(sessionKey);
      if (!identityEnabled && !token) {
        token = (await coreRequest<{ token: string }>('/identity/demo-session', { role: 'FAN' })).token;
        sessionStorage.setItem(sessionKey, token);
      }
      const existing = activeAttempt;
      const checked = existing ? existing.expectedUnitCents : acceptedPrice ?? (identityEnabled
        ? await confirmSelection({ line: selection.line, unitCents: cartUnitCents(selection.line, Math.round(selection.tier.price * 100)) }) : undefined);
      if (checked === null) return;
      const next = existing ?? { selection: fingerprint, holdKey: crypto.randomUUID(), paymentKey: crypto.randomUUID(), expectedUnitCents: checked };
      sessionStorage.setItem(attemptKey, JSON.stringify(next));
      setAttempt(next);
      if (next.method) setDraft(prev => ({ ...prev, method: next.method! }));
      const current = await coreRequest<Hold>('/reservations/hold', {
        eventId: selection.line.eventId, sectorId: selection.line.tierId, quantity: selection.line.qty, expectedUnitCents: next.expectedUnitCents,
      }, token ?? undefined, next.holdKey);
      setNow(Date.now());
      setHold(current);
    } catch (failure) {
      if (failure instanceof CoreError && failure.code === 'UNAUTHORIZED') {
        if (identityEnabled) auth.setProfile(null);
        else {
          sessionStorage.removeItem(sessionKey); sessionStorage.removeItem(attemptKey); setAttempt(null);
        }
      }
      if (failure instanceof CoreError && ['PRICE_CHANGED', 'QUOTA_EXCEEDED', 'SECTOR_CAPACITY_EXCEEDED', 'NOT_FOUND'].includes(failure.code)) {
        sessionStorage.removeItem(attemptKey); setAttempt(null); setHold(null);
      }
      setError(failure instanceof Error ? failure.message : 'No se pudo reservar.');
    } finally { guard.current = false; setBusy(false); }
  }

  useEffect(() => {
    if (!checkoutIntent || eventsState.status !== 'ready') return;
    clearCheckoutIntent();
    if (eligible && checkoutIntent.line.eventId === selection.line.eventId &&
      checkoutIntent.line.tierId === selection.line.tierId && checkoutIntent.line.qty === selection.line.qty)
      void reserve(checkoutIntent.unitCents);
    else setError('Tu carrito cambió antes de reservar. Revisa la selección.');
  }, [checkoutIntent, eventsState.status, eligible]);

  async function pay(event: FormEvent) {
    event.preventDefault();
    if (!eligible || !activeAttempt || !hold || guard.current) return;
    const validation = validateSimulatedPayment(draft);
    if (hasValidationErrors(validation)) {
      setFieldErrors(validation);
      setError('Revisa los datos ficticios del formulario antes de confirmar.');
      return;
    }
    setFieldErrors({});
    const attendee = identityEnabled ? auth.profile?.name : draft.cardHolder.trim() || 'Comprador DEMO';
    if (!attendee) return;
    if (!auth.requireAccount(undefined, true)) return;
    guard.current = true; setBusy(true); setError('');
    try {
      const token = identityEnabled ? undefined : sessionStorage.getItem(sessionKey) ?? undefined;
      if (!identityEnabled && !token) throw new Error('Vuelve a iniciar la sesión.');
      const next: LocalAttempt = { ...activeAttempt, method: activeAttempt.method ?? draft.method };
      sessionStorage.setItem(attemptKey, JSON.stringify(next)); setAttempt(next);
      // Seguridad: NUNCA se envían número de tarjeta, CVV, celular ni código de operación al backend.
      const result = await coreRequest<Result>('/payments/demo', { reservationId: hold.id, method: next.method }, token, next.paymentKey);
      const item = selection.event;
      for (const ticket of result.tickets) {
        if (identityEnabled) break;
        addDemoTicket({
          ticketId: ticket.id, eventId: item.id, eventSlug: item.slug, eventTitle: item.title, artist: item.artist,
          city: item.city, venue: item.venue, dateFormatted: formatLongDate(item.startsAt) + ' · ' + formatTime(item.startsAt),
          startsAt: item.startsAt, image: item.image, doorsTime: item.doors, zoneName: selection.tier.name, seatOrAccess: 'Entrada académica',
          holderName: attendee, pricePaid: hold.unitCents / 100, status: 'ACTIVA_DEMO', pulseHash: ticket.id, demoToken: ticket.token,
          orderId: result.order.id, createdAt: new Date().toISOString(),
        });
      }
      removeFromCart(item.id, selection.tier.id);
      sessionStorage.removeItem(attemptKey);
      // Limpia inmediatamente los campos ficticios de memoria
      setDraft(EMPTY_PAYMENT_DRAFT);
      setOrder(result);
      setTicketsOpen(true);
    } catch (failure) {
      if (identityEnabled && failure instanceof CoreError && failure.code === 'UNAUTHORIZED') auth.setProfile(null);
      setError(failure instanceof Error ? failure.message : 'No se pudo confirmar el pago simulado.');
    } finally { guard.current = false; setBusy(false); }
  }

  async function openSandbox() {
    const profile = auth.profile;
    if (!selection || !hold || !profile || !canOperateAsBuyer(profile) || guard.current) return;
    guard.current = true; setBusy(true); setError('');
    try {
      const result = await coreRequest<{ checkoutUrl: string }>('/payments/mercado-pago/start', { reservationId: hold.id });
      const target = new URL(result.checkoutUrl);
      if (target.origin !== 'https://www.mercadopago.com.pe' || target.pathname !== '/checkout/v1/redirect' ||
        !/^ORDTST[A-Z0-9]+$/.test(target.searchParams.get('order_id') ?? ''))
        throw new Error('Mercado Pago no devolvió un checkout de prueba válido.');
      const pending = { buyerId: profile.id, reservationId: hold.id, eventId: selection.line.eventId, sectorId: selection.line.tierId };
      sessionStorage.setItem(sandboxKey, JSON.stringify(pending));
      setSandboxReturn(pending);
      location.assign(target.href);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo iniciar Checkout Pro.'); }
    finally { guard.current = false; setBusy(false); }
  }

  async function verifySandbox() {
    if (!sandboxReturn || guard.current) return;
    guard.current = true; setBusy(true); setError('');
    try {
      const result = await coreRequest<{ state: 'paid' | 'pending' | 'expired' }>('/payments/mercado-pago/status',
        { reservationId: sandboxReturn.reservationId });
      if (result.state === 'pending') { setSandboxStatus('Mercado Pago aún no confirma el pago de prueba.'); return; }
      sessionStorage.removeItem(sandboxKey);
      setSandboxReturn(null);
      if (result.state === 'paid') {
        removeFromCart(sandboxReturn.eventId, sandboxReturn.sectorId);
        sessionStorage.removeItem(attemptKey);
        setSandboxPaid(true);
        setTicketsOpen(true);
      } else {
        sessionStorage.removeItem(attemptKey); setAttempt(null); setHold(null);
        setSandboxStatus('La reserva venció y no se emitieron entradas.');
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo verificar el pago de prueba.'); }
    finally { guard.current = false; setBusy(false); }
  }

  const remaining = hold ? Math.min(600, Math.max(0, Math.ceil((Date.parse(hold.expiresAt) - now) / 1000))) : 0;
  const expired = hold?.status === 'EXPIRED' || (hold?.status === 'PENDING_PAYMENT' && remaining === 0);
  const unitCents = hold?.unitCents ?? activeAttempt?.expectedUnitCents ?? (selection ? cartUnitCents(selection.line, Math.round(selection.tier.price * 100)) : 0);

  return <div className="commerce-page checkout">
    <div className="commerce-heading">
      <span className="eyebrow">AFORO / PAGO SIMULADO — SIN COBROS REALES</span>
      <h1>{order ? 'Pago simulado confirmado.' : 'Estás a un paso de vivirlo.'}</h1>
      <p>Pago simulado — Sin cobros reales. Utiliza únicamente datos ficticios para emitir entradas académicas.</p>
    </div>

    {error && <p role="alert" className="commerce-alert">{error}</p>}
    {sandboxStatus && <p role="status">{sandboxStatus}</p>}

    {sandboxPaid ? <div className="sim-success-card" role="status">
      <span className="sim-success-badge">Mercado Pago Sandbox · Confirmado</span>
      <h2>Tus entradas ya están en Wallet.</h2>
      <p className="sim-success-meta">La orden de prueba fue acreditada en API Core y los pases QR firmados están listos.</p>
      <button className="btn btn--accent" onClick={() => setTicketsOpen(true)}>Abrir AFORO Wallet</button>
    </div> :
    sandboxReturn ? <div className="checkout-form"><p>Mercado Pago Sandbox · Consulta el resultado del pago en API Core.</p>
      <button className="btn btn--accent" disabled={busy} onClick={() => void verifySandbox()}>Verificar pago de prueba</button></div> :
    order ? <div className="sim-success-card" role="status">
      <span className="sim-success-badge">Pago simulado exitoso</span>
      <h2>Nos vemos en la música.</h2>
      <p className="sim-success-meta">
        Pedido <strong>{order.order.id}</strong> · {order.tickets.length} {order.tickets.length === 1 ? 'entrada emitida' : 'entradas emitidas'} · {formatPrice(order.order.totalCents / 100)}
      </p>
      <button className="btn btn--accent" onClick={() => setTicketsOpen(true)}>Ver mis entradas en Wallet</button>
    </div> :
    !eligible ? <><p>{eventsState.status === 'loading' ? 'Cargando selección…' : 'Para la compra integrada, elige un sector con hasta cuatro entradas.'}</p>
      <button className="btn btn--accent" onClick={() => setCartOpen(true)}>Revisar carrito</button></> :
    <div className="checkout-grid">
      <div className="checkout-form">
        <div className="sim-checkout-banner" role="note">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d8f36a" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          <div>
            <strong>Pago simulado — Sin cobros reales</strong>
            <span>Usa únicamente datos ficticios. Ningún número de tarjeta, CVV, celular ni código se envía al servidor ni se almacena.</span>
          </div>
        </div>

        {!hold || !activeAttempt ? (
          <button className="btn btn--accent" disabled={busy} onClick={() => void reserve()}>
            {busy ? 'Reservando cupos…' : activeAttempt ? 'Recuperar reserva temporal' : 'Iniciar reserva (10 min)'}
          </button>
        ) : expired ? (
          <>
            <p>La reserva venció. Los cupos se liberan automáticamente en PostgreSQL.</p>
            <button className="btn btn--accent" onClick={() => { sessionStorage.removeItem(attemptKey); setAttempt(null); setHold(null); }}>
              Volver a reservar
            </button>
          </>
        ) : (
          <>
            <form onSubmit={pay} noValidate>
              <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
                <legend style={{ fontWeight: 700, marginBottom: '0.25rem' }}>Elige tu método de pago simulado</legend>
                <div className="sim-methods" role="group" aria-label="Métodos de pago simulados">
                  {methodMeta.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className="sim-method-card"
                      data-method={item.id}
                      aria-pressed={draft.method === item.id}
                      disabled={Boolean(activeAttempt.method && activeAttempt.method !== item.id)}
                      onClick={() => selectMethod(item.id)}
                    >
                      <span className="sim-method-icon">{item.icon}</span>
                      <span className="sim-method-title">{item.title}</span>
                      <span className="sim-method-sub">{item.subtitle}</span>
                    </button>
                  ))}
                </div>

                {draft.method === 'card' ? (
                  <div className="sim-fields">
                    <div className="sim-field sim-field--full">
                      <label htmlFor="sim-card-number">Número de tarjeta ficticia (16 dígitos)</label>
                      <input
                        id="sim-card-number"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="1111 2222 3333 4444"
                        maxLength={19}
                        value={draft.cardNumber}
                        aria-invalid={Boolean(fieldErrors.cardNumber)}
                        onChange={e => {
                          setDraft(prev => ({ ...prev, cardNumber: formatCardNumber(e.target.value) }));
                          if (fieldErrors.cardNumber) setFieldErrors(prev => ({ ...prev, cardNumber: undefined }));
                        }}
                      />
                      {fieldErrors.cardNumber && <span className="sim-field-error" role="alert">{fieldErrors.cardNumber}</span>}
                    </div>
                    <div className="sim-field sim-field--full">
                      <label htmlFor="sim-card-holder">Nombre del titular ficticio</label>
                      <input
                        id="sim-card-holder"
                        autoComplete="off"
                        maxLength={100}
                        placeholder="Ej. Andrea Quispe"
                        value={draft.cardHolder}
                        aria-invalid={Boolean(fieldErrors.cardHolder)}
                        onChange={e => {
                          setDraft(prev => ({ ...prev, cardHolder: e.target.value }));
                          if (fieldErrors.cardHolder) setFieldErrors(prev => ({ ...prev, cardHolder: undefined }));
                        }}
                      />
                      {fieldErrors.cardHolder && <span className="sim-field-error" role="alert">{fieldErrors.cardHolder}</span>}
                    </div>
                    <div className="sim-field">
                      <label htmlFor="sim-card-expiry">Vencimiento (MM/AA)</label>
                      <input
                        id="sim-card-expiry"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="12/28"
                        maxLength={5}
                        value={draft.cardExpiry}
                        aria-invalid={Boolean(fieldErrors.cardExpiry)}
                        onChange={e => {
                          setDraft(prev => ({ ...prev, cardExpiry: formatCardExpiry(e.target.value) }));
                          if (fieldErrors.cardExpiry) setFieldErrors(prev => ({ ...prev, cardExpiry: undefined }));
                        }}
                      />
                      {fieldErrors.cardExpiry && <span className="sim-field-error" role="alert">{fieldErrors.cardExpiry}</span>}
                    </div>
                    <div className="sim-field">
                      <label htmlFor="sim-card-cvv">CVV ficticio (3 dígitos)</label>
                      <input
                        id="sim-card-cvv"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="123"
                        maxLength={3}
                        value={draft.cardCvv}
                        aria-invalid={Boolean(fieldErrors.cardCvv)}
                        onChange={e => {
                          setDraft(prev => ({ ...prev, cardCvv: digitsOnly(e.target.value).slice(0, 3) }));
                          if (fieldErrors.cardCvv) setFieldErrors(prev => ({ ...prev, cardCvv: undefined }));
                        }}
                      />
                      {fieldErrors.cardCvv && <span className="sim-field-error" role="alert">{fieldErrors.cardCvv}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="sim-fields">
                    <div className="sim-field">
                      <label htmlFor="sim-wallet-phone">Celular ficticio {draft.method === 'yape' ? 'Yape' : 'Plin'} (9 dígitos)</label>
                      <input
                        id="sim-wallet-phone"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="987654321"
                        maxLength={9}
                        value={draft.walletPhone}
                        aria-invalid={Boolean(fieldErrors.walletPhone)}
                        onChange={e => {
                          setDraft(prev => ({ ...prev, walletPhone: digitsOnly(e.target.value).slice(0, 9) }));
                          if (fieldErrors.walletPhone) setFieldErrors(prev => ({ ...prev, walletPhone: undefined }));
                        }}
                      />
                      {fieldErrors.walletPhone && <span className="sim-field-error" role="alert">{fieldErrors.walletPhone}</span>}
                    </div>
                    <div className="sim-field">
                      <label htmlFor="sim-wallet-code">Código de operación simulado (6 dígitos)</label>
                      <input
                        id="sim-wallet-code"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="123456"
                        maxLength={6}
                        value={draft.walletCode}
                        aria-invalid={Boolean(fieldErrors.walletCode)}
                        onChange={e => {
                          setDraft(prev => ({ ...prev, walletCode: digitsOnly(e.target.value).slice(0, 6) }));
                          if (fieldErrors.walletCode) setFieldErrors(prev => ({ ...prev, walletCode: undefined }));
                        }}
                      />
                      {fieldErrors.walletCode && <span className="sim-field-error" role="alert">{fieldErrors.walletCode}</span>}
                    </div>
                  </div>
                )}

                <p className="sim-demo-note">
                  {draft.method === 'card'
                    ? 'Validación de formato interno para demostración académica (16 dígitos sin validación bancaria ni Luhn).'
                    : `Reglas internas de demostración para ${draft.method === 'yape' ? 'Yape' : 'Plin'} (9 dígitos + código de 6 dígitos). No representa una integración oficial con ${draft.method === 'yape' ? 'Yape' : 'Plin'}.`}
                </p>
              </fieldset>
              <div className="sim-actions">
                <button className="btn btn--accent" disabled={busy}>
                  {busy ? 'Procesando pago simulado…' : `Confirmar pago simulado · ${formatPrice(selection.line.qty * (unitCents / 100))}`}
                </button>
              </div>
            </form>

            {sandboxEnabled && hold.status === 'PENDING_PAYMENT' && (
              <div className="sim-sandbox-divider">
                <p><strong>Alternativa independiente:</strong> Mercado Pago Checkout Pro Sandbox (cuentas y tarjetas de prueba oficiales).</p>
                <button type="button" className="btn" disabled={busy} onClick={() => void openSandbox()}>
                  Pagar con Mercado Pago · Sandbox
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <aside className="purchase-summary">
        <Photo image={selection.event.image} />
        <PhotoCredit image={selection.event.image} />
        <h2>{selection.event.artist}</h2>
        <p>{formatLongDate(selection.event.startsAt)} · {formatTime(selection.event.startsAt)}</p>
        <p>{selection.line.qty} × {publicLabel(selection.tier.name)}</p>
        <strong>{formatPrice(selection.line.qty * (unitCents / 100))}</strong>
        {hold?.status === 'PENDING_PAYMENT' && <p className="reservation-clock">Reserva temporal · {remaining} s</p>}
      </aside>
    </div>}
  </div>;
}

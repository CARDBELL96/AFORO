import { coreEnabled, identityEnabled } from '../lib/commerce/core-client';
import { publicLabel } from '../lib/presentation';
import { useEffect, useRef, useState } from 'react';
import { Link, navigate, useRoute } from '../router';
import { cartCount, resolveLines } from '../lib/cart';
import { useDialog } from '../lib/hooks';
import { dateLabel, formatPrice } from '../lib/format';
import { useStore } from '../lib/store';
import { demoCommerce } from '../lib/commerce/demo';
import { displayTier } from '../lib/venue';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { Stepper } from './Stepper';

export function CartDrawer() {
  const {
    cartOpen,
    setCartOpen,
    lines,
    events,
    eventsState,
    setQty,
    removeFromCart,
    clearCart,
    selectTickets,
    selectionState,
    cartUnitCents,
  } = useStore();
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState('');
  const [nowTick, setNowTick] = useState(Date.now);
  const ref = useRef<HTMLElement>(null);
  const close = () => setCartOpen(false);
  useDialog(ref, cartOpen, close);
  const { search } = useRoute();

  useEffect(() => {
    if (!cartOpen) {
      setConfirmClear(false);
      setError('');
      return;
    }
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [cartOpen]);

  const ready = eventsState.status === 'ready';
  const resolved = resolveLines(lines, events);
  const unavailable = ready ? lines.filter((l) => !resolved.some((r) => r.line === l)) : [];
  const totalCount = cartCount(lines);

  // Mostrar tiempo restante únicamente cuando exista una sesión local activa (en modo Core el TTL corre en /checkout)
  const activeSession = !coreEnabled && cartOpen ? demoCommerce.read().session : null;
  const remainingSec =
    activeSession && activeSession.status === 'active' && activeSession.expiresAt > nowTick
      ? Math.ceil((activeSession.expiresAt - nowTick) / 1000)
      : 0;

  const subtotalSoles =
    resolved.reduce((sum, { line, tier }) => sum + cartUnitCents(line, Math.round(tier.price * 100)) * line.qty, 0) /
    100;

  const checkout = () => {
    if (identityEnabled) {
      selectTickets(
        resolved.map(({ line, tier }) => ({
          line,
          unitCents: cartUnitCents(line, Math.round(tier.price * 100)),
        })),
        'checkout',
        close,
      );
      return;
    }
    try {
      if (!coreEnabled) demoCommerce.begin(lines, events, Date.now(), true);
      close();
      navigate('/checkout');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa tu carrito.');
    }
  };

  return (
    <div className="drawer commerce-cart w14-cart" data-open={cartOpen} aria-hidden={!cartOpen} inert={!cartOpen}>
      <div className="drawer__scrim" onClick={close} />
      <aside
        ref={ref}
        className="drawer__panel w14-cart__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        tabIndex={-1}
      >
        <header className="w14-cart__head">
          <div>
            <span className="w14-cart__eyebrow">
              {coreEnabled ? 'AFORO / TU SELECCIÓN' : 'AFORO / SELECCIÓN DEMO'}
            </span>
            <h2 id="cart-title" className="w14-cart__title">
              Tu carrito <span className="w14-cart__count">{totalCount}</span>
            </h2>
          </div>
          <button type="button" className="w14-cart__close" onClick={close} aria-label="Cerrar carrito">
            <Icon name="close" size={18} />
          </button>
        </header>

        {remainingSec > 0 && resolved.length > 0 && (
          <div className="w14-cart__timer" role="timer" aria-label="Tiempo restante de sesión DEMO activa">
            <span>
              <Icon name="clock" size={14} /> Sesión de compra DEMO activa
            </span>
            <strong>
              {String(Math.floor(remainingSec / 60)).padStart(2, '0')}:{String(remainingSec % 60).padStart(2, '0')}
            </strong>
          </div>
        )}

        <div className="drawer__body w14-cart__body">
          {search.includes('checkout=') && (
            <p className="commerce-alert" role="status">
              La sesión de compra terminó o cambió tu selección. Tus entradas siguen en el carrito; puedes iniciar otra operación.
            </p>
          )}
          {identityEnabled && selectionState.error && cartOpen && (
            <p className="commerce-alert" role="alert">
              {selectionState.error}
            </p>
          )}
          {!ready && lines.length > 0 && <p role="status">Cargando tus entradas…</p>}

          {ready && lines.length === 0 && (
            <div className="w14-cart__empty">
              <div className="w14-cart__empty-icon" aria-hidden="true">
                <Icon name="bag" size={24} />
              </div>
              <h3>Tu selección está vacía</h3>
              <p>Explora la cartelera de conciertos en el Perú y elige tus sectores para reservar entradas.</p>
              <Link to="/eventos" className="btn btn--accent" onClick={close}>
                Explorar cartelera <Icon name="arrow-right" size={17} />
              </Link>
            </div>
          )}

          {resolved.length > 0 && (
            <ul className="cart-lines w14-cart__lines">
              {resolved.map(({ line, event, tier }) => {
                const unitCents = cartUnitCents(line, Math.round(tier.price * 100));
                return (
                  <li key={`${line.eventId}:${line.tierId}`} className="cart-line w14-cart__line">
                    <Link
                      to={`/eventos/${event.slug}`}
                      className="w14-cart__thumb"
                      onClick={close}
                      aria-label={`Ver ${publicLabel(event.title)}`}
                    >
                      <Photo image={event.image} mode="poster" />
                    </Link>

                    <div className="w14-cart__info">
                      <span className="w14-cart__meta">
                        {dateLabel(event)} · {event.city}
                      </span>
                      <strong className="w14-cart__name">{publicLabel(event.title)}</strong>
                      <span className="w14-cart__venue">{publicLabel(event.venue)}</span>
                      <div className="w14-cart__tier-row">
                        <span className="w14-cart__tier-pill">{displayTier(tier.name)}</span>
                        <small>{formatPrice(unitCents / 100)} c/u</small>
                      </div>

                      <div className="w14-cart__ctrl">
                        <Stepper
                          value={line.qty}
                          min={0}
                          onChange={(q) => setQty(line.eventId, line.tierId, q)}
                          label={`${displayTier(tier.name)} de ${publicLabel(event.title)}`}
                        />
                        <button
                          type="button"
                          className="w14-cart__remove"
                          onClick={() => removeFromCart(line.eventId, line.tierId)}
                        >
                          Quitar
                        </button>
                      </div>
                    </div>

                    <div className="w14-cart__sum">
                      <strong>{formatPrice((unitCents * line.qty) / 100)}</strong>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {unavailable.length > 0 && (
            <div className="commerce-alert">
              <p>Hay selecciones que ya no están disponibles.</p>
              <button
                type="button"
                className="link-btn"
                onClick={() => unavailable.forEach((l) => removeFromCart(l.eventId, l.tierId))}
              >
                Quitar no disponibles
              </button>
            </div>
          )}
          {error && (
            <p className="commerce-alert" role="alert">
              {error}
            </p>
          )}
        </div>

        {resolved.length > 0 && (
          <footer className="w14-cart__foot">
            <div className="w14-cart__summary">
              <div>
                <span>Resumen ({totalCount} {totalCount === 1 ? 'entrada' : 'entradas'})</span>
                <small>Total referencial · Sin cargos adicionales</small>
              </div>
              <strong>{formatPrice(subtotalSoles)}</strong>
            </div>

            <button
              type="button"
              className="btn btn--accent btn--block"
              onClick={checkout}
              disabled={unavailable.length > 0 || selectionState.busy}
            >
              Continuar con la compra →
            </button>

            <p className="w14-cart__fine">
              {coreEnabled
                ? 'Este carrito no bloquea inventario. El bloqueo temporal (TTL) inicia al confirmar la reserva en checkout.'
                : 'Simulación académica · Sin venta oficial ni bloqueo de inventario real.'}
            </p>

            {confirmClear ? (
              <div className="w14-cart__clear-confirm" role="group" aria-label="Confirmar vaciado">
                <span>¿Quitar todas tus selecciones?</span>
                <div>
                  <button
                    type="button"
                    className="w14-cart__remove"
                    onClick={() => {
                      clearCart();
                      setConfirmClear(false);
                    }}
                  >
                    Sí, vaciar
                  </button>
                  <button type="button" className="w14-cart__keep" onClick={() => setConfirmClear(false)}>
                    Conservar
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="w14-cart__clear-btn" onClick={() => setConfirmClear(true)}>
                Vaciar carrito
              </button>
            )}
          </footer>
        )}
      </aside>
    </div>
  );
}

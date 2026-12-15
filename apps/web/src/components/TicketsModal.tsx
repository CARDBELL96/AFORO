import { coreEnabled } from '../lib/commerce/core-client';
import { publicLabel, ticketReference } from '../lib/presentation';
import { useEffect, useRef, useState } from 'react';
import { Link } from '../router';
import { useStore } from '../lib/store';
import type { WalletTicket } from '../lib/commerce/contracts';
import { walletSection, ticketEvent, ticketState } from '../lib/commerce/wallet';
import { displayTier } from '../lib/venue';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { DigitalTicket, TicketQr } from './DigitalTicket';
import { dismissWithMotion } from '../lib/navigation-motion';
import { groupTickets } from '../lib/commerce/wallet-presentation';

type View = 'list' | 'detail' | 'qr' | 'delete';

export function TicketsModal() {
  const {
    ticketsOpen,
    setTicketsOpen,
    tickets,
    removeDemoTicket,
    events,
    eventsState,
    reload,
    setCartOpen,
    setSearchOpen,
    closeQuickEvent,
    commerceError,
  } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<'upcoming' | 'history'>('upcoming');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [view, setView] = useState<View>('list');
  const previousOpen = useRef(false);
  const close = () => dismissWithMotion(dialog.current, () => setTicketsOpen(false));

  const nowMs = Date.now();
  const upcomingCount = tickets.filter((t) => walletSection(t, events, nowMs) === 'upcoming').length;
  const historyCount = tickets.filter((t) => walletSection(t, events, nowMs) === 'history').length;

  const filtered = (tickets as WalletTicket[])
    .filter(
      (ticket) =>
        walletSection(ticket, events, nowMs) === section &&
        `${publicLabel(ticket.artist)} ${publicLabel(ticket.eventTitle)} ${ticket.city} ${ticket.holderName} ${ticket.zoneName} ${ticket.ticketId} ${ticketReference(ticket.ticketId)}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => {
      const x = Date.parse(a.startsAt ?? a.createdAt) || 0;
      const y = Date.parse(b.startsAt ?? b.createdAt) || 0;
      return section === 'upcoming' ? x - y : y - x;
    });

  const groups = groupTickets(filtered);
  const selected = filtered.find((t) => t.ticketId === selectedId) ?? filtered[0];
  const activeGroup = selected ? groups.find((g) => g.tickets.some((t) => t.ticketId === selected.ticketId)) : undefined;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (ticketsOpen) {
      if (!previousOpen.current) {
        setView('list');
        setQuery('');
        setSection('upcoming');
      }
      setCartOpen(false);
      setSearchOpen(false);
      closeQuickEvent();
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
    previousOpen.current = ticketsOpen;
  }, [ticketsOpen, setCartOpen, setSearchOpen, closeQuickEvent]);

  useEffect(() => {
    if (!ticketsOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [ticketsOpen]);

  useEffect(() => {
    if (view !== 'list' && ticketsOpen) detail.current?.focus();
    // Al cambiar de vista en móvil, desplazar al inicio del contenedor del modal para que el boleto y el encabezado sean visibles desde arriba
    if (ticketsOpen && dialog.current) {
      dialog.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [view, selectedId, ticketsOpen]);

  // Soporte del botón Atrás del dispositivo/navegador al navegar lista ↔ detalle ↔ QR en móvil
  useEffect(() => {
    if (!ticketsOpen) return;
    const isMobileViewport = () => matchMedia('(max-width: 900px)').matches;
    const onPopState = () => {
      if (!isMobileViewport()) return;
      setView((current) => {
        if (current === 'qr' || current === 'delete') return 'detail';
        if (current === 'detail') return 'list';
        return current;
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [ticketsOpen]);

  const navigateView = (next: View) => {
    if (matchMedia('(max-width: 900px)').matches && next !== view && next !== 'list') {
      try {
        window.history.pushState({ aforoWalletView: next }, '');
      } catch {
        // Ignorar en contextos restringidos
      }
    }
    setView(next);
  };

  const cancel = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (view === 'qr' || view === 'delete') {
      setView('detail');
      return;
    }
    if (view === 'detail' && matchMedia('(max-width:900px)').matches) {
      setView('list');
      return;
    }
    close();
  };

  const isEmpty = eventsState.status === 'ready' && filtered.length === 0;

  return (
    <dialog
      ref={dialog}
      className={`wallet-dialog w14-wallet-dialog ${isEmpty ? 'is-compact' : ''}`}
      aria-labelledby="wallet-title"
      onCancel={cancel}
      onClose={close}
    >
      <div className="wallet w14-wallet" data-view={view} data-empty={isEmpty} data-ready={eventsState.status === 'ready'}>
        <header className="w14-wallet__header w36-wallet__header">
          <div className="w36-wallet__header-main">
            {view !== 'list' && (
              <button
                type="button"
                className="w36-mobile-back"
                onClick={() => setView(view === 'qr' || view === 'delete' ? 'detail' : 'list')}
                aria-label={view === 'qr' || view === 'delete' ? 'Volver al boleto' : 'Volver a mis entradas'}
              >
                ← {view === 'qr' || view === 'delete' ? 'Boleto' : 'Mis entradas'}
              </button>
            )}
            <div className="w36-wallet__title-block">
              <span className="w14-wallet__eyebrow">
                {coreEnabled ? 'TUS NOCHES / EN UN SOLO LUGAR' : 'TUS NOCHES / EN UN SOLO LUGAR · DEMO'}
              </span>
              <h2 id="wallet-title">
                AFORO <em>Wallet.</em>
              </h2>
            </div>
          </div>
          <button type="button" className="w14-wallet__close w36-wallet__close" onClick={close} aria-label="Cerrar Mis entradas">
            <span className="w36-wallet__close-label">Cerrar</span> <Icon name="close" size={16} />
          </button>
        </header>

        <div className="w14-wallet__toolbar">
          <nav className="w14-wallet__tabs" aria-label="Secciones de entradas">
            <button
              type="button"
              aria-pressed={section === 'upcoming'}
              onClick={() => {
                setSection('upcoming');
                setView('list');
              }}
            >
              Próximas <span>{upcomingCount}</span>
            </button>
            <button
              type="button"
              aria-pressed={section === 'history'}
              onClick={() => {
                setSection('history');
                setView('list');
              }}
            >
              Historial <span>{historyCount}</span>
            </button>
          </nav>

          <span className="w14-wallet__badge-demo">
            {coreEnabled ? 'QR Ed25519 verificable en AFORO Access' : 'Simulación académica · Sin validez de ingreso'}
          </span>
        </div>

        {commerceError && (
          <p className="commerce-alert" role="alert">
            {commerceError}
          </p>
        )}

        {eventsState.status !== 'ready' ? (
          eventsState.status === 'error' ? (
            <p role="status" className="wallet-muted">
              No pudimos cargar el catálogo; tus pases siguen guardados. Vuelve a cargarlo para consultar tus entradas.
              <button type="button" className="link-btn" onClick={reload}>
                Volver a cargar catálogo
              </button>
            </p>
          ) : (
            <div className="w36-wallet-skeleton" role="status" aria-label="Preparando tus entradas">
              <div className="w36-skel-sidebar">
                <div className="w36-skel w36-skel--input" />
                <div className="w36-skel w36-skel--item" />
                <div className="w36-skel w36-skel--item" />
              </div>
              <div className="w36-skel-card">
                <div className="w36-skel w36-skel--photo" />
                <div className="w36-skel w36-skel--title" />
                <div className="w36-skel w36-skel--grid" />
                <div className="w36-skel w36-skel--qr" />
              </div>
            </div>
          )
        ) : isEmpty ? (
          <div className="w14-wallet__empty-stage">
            <div className="w14-wallet__search-wrap">
              <Icon name="search" size={16} />
              <input
                type="search"
                placeholder="Buscar por artista, ciudad o código…"
                aria-label="Buscar en mis entradas"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button type="button" className="w12-ctrl-btn" onClick={() => setQuery('')}>
                  Limpiar
                </button>
              )}
            </div>

            <div className="w14-wallet__empty-card">
              <div className="w14-wallet__empty-icon" aria-hidden="true">
                <Icon name="ticket" size={24} />
              </div>
              <h3>
                {query
                  ? 'Sin coincidencias en tu Wallet'
                  : section === 'upcoming'
                    ? 'Aún no tienes próximas entradas'
                    : 'No hay pases en tu historial'}
              </h3>
              <p>
                {query
                  ? `No encontramos pases para «${query}» en esta sección.`
                  : section === 'upcoming'
                    ? historyCount > 0
                      ? `Tienes ${historyCount} ${historyCount === 1 ? 'pase archivado' : 'pases archivados'} en Historial. También puedes explorar la cartelera para emitir nuevas entradas.`
                      : 'Explora la cartelera y completa una reserva para coleccionar tus entradas digitales con QR.'
                    : 'Las entradas de fechas pasadas o utilizadas aparecerán ordenadas aquí.'}
              </p>

              <div className="w14-wallet__empty-actions">
                <Link className="btn btn--accent" to="/eventos" onClick={close}>
                  Explorar eventos <Icon name="arrow-right" size={17} />
                </Link>
                {section === 'upcoming' && historyCount > 0 && !query && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => {
                      setSection('history');
                      setView('list');
                    }}
                  >
                    Ver historial ({historyCount})
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="wallet-layout w14-wallet__layout">
            <aside className="wallet-sidebar w14-wallet__sidebar" inert={view === 'qr' || view === 'delete'}>
              <div className="w14-wallet__search-wrap">
                <Icon name="search" size={16} />
                <input
                  type="search"
                  placeholder="Artista, ciudad o código…"
                  aria-label="Buscar en mis entradas"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div className="wallet-list w14-wallet__list" aria-label="Tus boletos">
                {groups.map((group) => {
                  const event = ticketEvent(group.ticket, events);
                  const image = group.ticket.image ?? event?.image;
                  return (
                    <section
                      className="w14-wallet__group"
                      key={group.key}
                      aria-label={`${publicLabel(group.ticket.artist)}, ${group.tickets.length} entradas`}
                    >
                      <header className="w14-wallet__group-head">
                        {image ? (
                          <Photo image={image} mode="poster" />
                        ) : (
                          <span className="wallet-archive-thumb">AFR</span>
                        )}
                        <div>
                          <strong>{publicLabel(group.ticket.artist || group.ticket.eventTitle)}</strong>
                          <small>
                            {group.ticket.dateFormatted} · {group.ticket.city}
                          </small>
                          <span className={`w14-wallet__pill ${section === 'upcoming' ? 'is-upcoming' : 'is-history'}`}>
                            {publicLabel(ticketState(group.ticket, events, nowMs))}
                          </span>
                        </div>
                      </header>

                      {group.tickets.map((ticket, index) => (
                        <button
                          key={ticket.ticketId}
                          type="button"
                          className={`w14-wallet__item ${ticket.ticketId === selected?.ticketId ? 'is-active' : ''}`}
                          aria-pressed={ticket.ticketId === selected?.ticketId}
                          aria-label={`${ticketReference(ticket.ticketId)}, ${publicLabel(ticket.zoneName)}, ${publicLabel(ticket.holderName)}`}
                          onClick={() => {
                            setSelectedId(ticket.ticketId);
                            navigateView('detail');
                          }}
                        >
                          <div>
                            <strong>
                              {displayTier(ticket.zoneName)} <span>· {publicLabel(ticket.holderName)}</span>
                            </strong>
                            <small>
                              Boleto {index + 1} de {group.tickets.length} · {ticketReference(ticket.ticketId)}
                            </small>
                          </div>
                          <span className="w36-item-cta">
                            Ver <Icon name="arrow-up-right" size={15} />
                          </span>
                        </button>
                      ))}
                    </section>
                  );
                })}
              </div>
            </aside>

            <div ref={detail} className="wallet-detail w14-wallet__detail" tabIndex={-1}>
              {view === 'qr' && selected ? (
                <section className="w14-wallet__qr-focus w36-qr-focus">
                  <button type="button" className="w12-ctrl-btn" onClick={() => setView('detail')}>
                    ← Volver al boleto
                  </button>
                  <span className="w14-wallet__eyebrow">
                    {coreEnabled ? 'AFORO / QR PROTEGIDO · ED25519' : 'AFORO / QR PROTEGIDO · DEMO'}
                  </span>
                  <h3>{publicLabel(selected.eventTitle || selected.artist)}</h3>
                  <p className="w36-qr-focus__meta">
                    {displayTier(selected.zoneName)} · {publicLabel(selected.holderName)}
                  </p>
                  <div className="w14-wallet__qr-plate w36-qr-focus__plate">
                    <TicketQr ticket={selected} large />
                  </div>
                  <code className="w14-wallet__qr-code">{ticketReference(selected.ticketId)}</code>
                  <p>
                    {coreEnabled
                      ? 'Código QR firmado listo para escaneo en AFORO Access. Fondo blanco puro sin filtros ni reflejos.'
                      : 'QR de demostración libre de distorsión, filtros o reflejos. No está firmado ni es válido para ingreso real.'}
                  </p>
                </section>
              ) : view === 'delete' && selected ? (
                <section className="w14-wallet__delete">
                  <span className="w14-wallet__eyebrow">OCULTAR EN ESTA BILLETERA</span>
                  <h3>¿Ocultar este pase de tu vista?</h3>
                  <p>
                    {publicLabel(selected.artist || selected.eventTitle)} · {displayTier(selected.zoneName)}
                  </p>
                  <p className="w14-wallet__delete-note">
                    Se quitará únicamente de esta vista local. No representa una cancelación ni reembolso.
                  </p>
                  <div className="w14-wallet__empty-actions">
                    <button
                      type="button"
                      className="btn btn--accent"
                      onClick={() => {
                        removeDemoTicket(selected.ticketId);
                        setSelectedId('');
                        setView('list');
                      }}
                    >
                      Sí, quitar pase
                    </button>
                    <button type="button" className="btn btn--ghost" onClick={() => setView('detail')}>
                      Conservar mi pase
                    </button>
                  </div>
                </section>
              ) : selected ? (
                <>
                  <button type="button" className="wallet-back w12-ctrl-btn" onClick={() => setView('list')}>
                    ← Volver a mis entradas
                  </button>
                  <DigitalTicket
                    key={selected.ticketId}
                    ticket={selected}
                    events={events}
                    groupTickets={activeGroup?.tickets}
                    onSelectTicket={(ticketId) => {
                      setSelectedId(ticketId);
                      setView('detail');
                    }}
                    onQr={() => navigateView('qr')}
                    onDelete={() => navigateView('delete')}
                    onClose={close}
                  />
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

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
  const close = () => setTicketsOpen(false);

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
  }, [view, selectedId, ticketsOpen]);

  const cancel = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (view === 'qr' || view === 'delete') {
      setView('detail');
      return;
    }
    if (view === 'detail' && matchMedia('(max-width:767px)').matches) {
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
        <header className="w14-wallet__header">
          <div>
            <span className="w14-wallet__eyebrow">TUS NOCHES / EN UN SOLO LUGAR · DEMO</span>
            <h2 id="wallet-title">
              AFORO <em>Wallet.</em>
            </h2>
          </div>
          <button type="button" className="w14-wallet__close" onClick={close} aria-label="Cerrar Mis entradas">
            Cerrar <Icon name="close" size={16} />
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

          <span className="w14-wallet__badge-demo">Simulación académica · Sin validez de ingreso</span>
        </div>

        {commerceError && (
          <p className="commerce-alert" role="alert">
            {commerceError}
          </p>
        )}

        {eventsState.status !== 'ready' ? (
          <p role="status" className="wallet-muted">
            {eventsState.status === 'error'
              ? 'No pudimos cargar el catálogo; tus pases siguen guardados. Vuelve a cargarlo para consultar tus entradas.'
              : 'Preparando tus entradas…'}
            {eventsState.status === 'error' && (
              <button type="button" className="link-btn" onClick={reload}>
                Volver a cargar catálogo
              </button>
            )}
          </p>
        ) : isEmpty ? (
          /* Estado vacío compacto, elegante y sin rectángulo crema sobredimensionado */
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
                      ? `Tienes ${historyCount} ${historyCount === 1 ? 'pase archivado' : 'pases archivados'} en Historial. También puedes explorar la cartelera para emitir nuevos pases DEMO.`
                      : 'Explora la cartelera y completa una compra DEMO para coleccionar tus entradas digitales con QR.'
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
                          <strong>{publicLabel(group.ticket.artist)}</strong>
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
                            setView('detail');
                          }}
                        >
                          <div>
                            <strong>
                              {displayTier(ticket.zoneName)} <span>· {publicLabel(ticket.holderName)}</span>
                            </strong>
                            <small>
                              Boleto {index + 1} · {ticketReference(ticket.ticketId)}
                            </small>
                          </div>
                          <Icon name="arrow-up-right" size={15} />
                        </button>
                      ))}
                    </section>
                  );
                })}
              </div>
            </aside>

            <div ref={detail} className="wallet-detail w14-wallet__detail" tabIndex={-1}>
              {view === 'qr' && selected ? (
                <section className="w14-wallet__qr-focus">
                  <button type="button" className="w12-ctrl-btn" onClick={() => setView('detail')}>
                    ← Volver al boleto
                  </button>
                  <span className="w14-wallet__eyebrow">AFORO / QR PROTEGIDO · DEMO</span>
                  <h3>{publicLabel(selected.artist)}</h3>
                  <div className="w14-wallet__qr-plate">
                    <TicketQr ticket={selected} large />
                  </div>
                  <code className="w14-wallet__qr-code">{ticketReference(selected.ticketId)}</code>
                  <p>
                    QR de demostración libre de distorsión, filtros o reflejos. No está firmado ni es válido para ingreso real.
                  </p>
                </section>
              ) : view === 'delete' && selected ? (
                <section className="w14-wallet__delete">
                  <span className="w14-wallet__eyebrow">ELIMINACIÓN LOCAL</span>
                  <h3>¿Eliminar este pase de tu Wallet?</h3>
                  <p>
                    {publicLabel(selected.artist)} · {displayTier(selected.zoneName)}
                  </p>
                  <p className="w14-wallet__delete-note">
                    Se quitará únicamente de esta billetera local DEMO. No representa una cancelación ni reembolso.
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
                      Sí, eliminar pase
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
                    onQr={() => setView('qr')}
                    onDelete={() => setView('delete')}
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

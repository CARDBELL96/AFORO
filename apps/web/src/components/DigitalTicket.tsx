import { coreEnabled } from '../lib/commerce/core-client';
import { publicLabel, ticketReference } from '../lib/presentation';
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { AforoEvent } from '../data/events';
import type { WalletTicket } from '../lib/commerce/contracts';
import { qrGeometry, resolveTicketGate, splitTicketDateTime, ticketSvg } from '../lib/commerce/qr';
import { ticketToken, ticketEvent, ticketState } from '../lib/commerce/wallet';
import { getExperienceTheme } from '../lib/experience-themes';
import { formatPrice } from '../lib/format';
import { displayTier } from '../lib/venue';
import { Link } from '../router';
import { Photo, PhotoCredit } from './Photo';

/** Bloque QR inmutable: fondo #ffffff puro, módulos #000000 puros, quiet zone >= 4 módulos intacto, sin filtros ni tilt 3D. */
export function TicketQr({ ticket, large = false }: { ticket: WalletTicket; large?: boolean }) {
  const geometry = useMemo(() => qrGeometry(ticketToken(ticket)), [ticket.ticketId, ticket.demoToken]);
  return (
    <svg
      className={`ticket-qr ${large ? 'is-large' : ''}`}
      viewBox={`0 0 ${geometry.size} ${geometry.size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={coreEnabled ? 'Código QR firmado de entrada AFORO' : 'QR de identificador DEMO; sin validez de ingreso'}
    >
      <rect width={geometry.size} height={geometry.size} fill="#ffffff" />
      <path d={geometry.path} fill="#000000" />
    </svg>
  );
}

function resolveStatusTone(ticket: WalletTicket, stateLabel: string): {
  tone: 'valid' | 'used' | 'past' | 'invalid';
  label: string;
} {
  const raw = String(ticket.status || '').toUpperCase();
  if (raw === 'CANCELLED' || raw === 'CANCELADA') return { tone: 'invalid', label: 'Cancelada' };
  if (raw === 'INVALID' || raw === 'REVOKED' || raw === 'INVALIDA') return { tone: 'invalid', label: 'Inválida' };
  if (raw === 'USADA_DEMO' || raw === 'USED') return { tone: 'used', label: coreEnabled ? 'Utilizada' : 'Utilizada · DEMO' };
  if (/pasada|histórico|archivo/i.test(stateLabel)) return { tone: 'past', label: publicLabel(stateLabel) };
  return { tone: 'valid', label: coreEnabled ? 'Entrada válida' : 'Entrada válida · DEMO' };
}

export function DigitalTicket({
  ticket,
  events,
  groupTickets,
  onSelectTicket,
  onQr,
  onDelete,
  onClose,
}: {
  ticket: WalletTicket;
  events: AforoEvent[];
  groupTickets?: WalletTicket[];
  onSelectTicket?: (ticketId: string) => void;
  onQr: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const event = ticketEvent(ticket, events);
  const image = ticket.image ?? event?.image;
  const theme = getExperienceTheme(
    event ?? { slug: ticket.eventId, genre: 'festivales', tags: [], title: ticket.eventTitle },
  );
  const [notice, setNotice] = useState('');
  const [downloading, setDownloading] = useState(false);

  const rawState = ticketState(ticket, events, Date.now());
  const statusInfo = resolveStatusTone(ticket, rawState);
  const { dateLabel, timeLabel } = splitTicketDateTime(ticket);
  const gate = resolveTicketGate(ticket, event);

  const siblings = groupTickets && groupTickets.length > 1 ? groupTickets : null;
  const activeIndex = siblings ? Math.max(0, siblings.findIndex((t) => t.ticketId === ticket.ticketId)) : 0;

  const goSibling = (delta: number) => {
    if (!siblings || !onSelectTicket) return;
    const nextIdx = (activeIndex + delta + siblings.length) % siblings.length;
    const next = siblings[nextIdx];
    if (next) onSelectTicket(next.ticketId);
  };

  const onCarouselKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!siblings || !onSelectTicket) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goSibling(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goSibling(1);
    }
  };

  const download = async () => {
    setDownloading(true);
    setNotice('');
    try {
      let imageData = '';
      if (image) {
        try {
          const src = image.photography?.src ?? image.photo;
          const response = await fetch(src);
          if (!response.ok) throw new Error('Imagen no disponible');
          const blob = await response.blob();
          // Validación estricta de MIME según SEC-018-01
          if (['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) {
            imageData = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          }
        } catch {
          setNotice('La fotografía no estaba disponible; el boleto se descarga con tus datos y QR.');
        }
      }
      const svgMarkup = ticketSvg({ ...ticket, image }, imageData, {
        live: coreEnabled,
        gate,
        statusLabel: statusInfo.label,
      });
      const url = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `AFORO-${ticketReference(ticket.ticketId)}.svg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setNotice('No pudimos descargar el boleto. Vuelve a intentarlo.');
    } finally {
      setDownloading(false);
    }
  };

  const cardStyle = {
    '--pass-accent': theme.accent,
    '--pass-accent-ink': theme.accentInk,
    '--pass-deep': theme.deep,
  } as CSSProperties;

  return (
    <div
      className="digital-ticket-wrap w11-wallet-wrap w36-pass-wrap"
      data-identity={theme.identity}
      data-ticket-status={statusInfo.tone}
      style={cardStyle}
      onKeyDown={onCarouselKeyDown}
    >
      {/* Selector accesible entre múltiples boletos de una misma compra */}
      {siblings && onSelectTicket && (
        <nav className="w36-carousel" aria-label="Navegación entre entradas de esta compra">
          <button
            type="button"
            className="w36-carousel__btn"
            onClick={() => goSibling(-1)}
            aria-label="Entrada anterior"
          >
            <span aria-hidden="true">←</span>
            <span className="w36-carousel__btn-label">Anterior</span>
          </button>
          <div className="w36-carousel__status" aria-live="polite">
            <strong>
              Entrada {activeIndex + 1} de {siblings.length}
            </strong>
            <div className="w36-carousel__dots" role="tablist" aria-label="Seleccionar entrada">
              {siblings.map((item, idx) => (
                <button
                  key={item.ticketId}
                  type="button"
                  role="tab"
                  aria-selected={item.ticketId === ticket.ticketId}
                  aria-label={`Entrada ${idx + 1} de ${siblings.length}: ${displayTier(item.zoneName)}`}
                  className={`w36-carousel__dot ${item.ticketId === ticket.ticketId ? 'is-active' : ''}`}
                  onClick={() => onSelectTicket(item.ticketId)}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            className="w36-carousel__btn"
            onClick={() => goSibling(1)}
            aria-label="Entrada siguiente"
          >
            <span className="w36-carousel__btn-label">Siguiente</span>
            <span aria-hidden="true">→</span>
          </button>
        </nav>
      )}

      {/* Boleto digital editorial premium con separación clara entre zona comercial y validación QR */}
      <article className={`digital-ticket w36-pass w36-pass--${statusInfo.tone}`} aria-label={`Boleto ${publicLabel(ticket.eventTitle)}`}>
        <div className="w36-pass__commercial">
          <div className="w36-pass__media">
            {image ? (
              <Photo image={image} eager />
            ) : (
              <div className="ticket-archive-art">
                <span>aforo</span>
                <small>ARCHIVO DE EXPERIENCIAS</small>
              </div>
            )}
            <span className="w36-pass__seal" aria-hidden="true">
              {theme.label}
            </span>
          </div>

          <div className="w36-pass__content">
            <div className="w36-pass__brand-row">
              <span className="w36-pass__brand" aria-label="AFORO">
                <svg width="22" height="16" viewBox="0 0 28 24" aria-hidden="true">
                  <rect x="0" y="7" width="3.5" height="10" rx="1.75" fill="currentColor" />
                  <rect x="6" y="3" width="3.5" height="18" rx="1.75" fill="currentColor" />
                  <rect x="12" y="0" width="3.5" height="24" rx="1.75" fill="currentColor" />
                  <rect x="18" y="4" width="3.5" height="16" rx="1.75" fill="currentColor" />
                  <rect x="24" y="8" width="3.5" height="8" rx="1.75" fill="currentColor" />
                </svg>
                <span>aforo</span>
              </span>
              <span className={`wallet-state w36-pass__status w36-pass__status--${statusInfo.tone}`}>
                {statusInfo.label}
              </span>
            </div>

            <div className="w36-pass__heading">
              <h3>{publicLabel(ticket.eventTitle || ticket.artist)}</h3>
              <p>
                {publicLabel(ticket.venue)}
                {ticket.city ? ` · ${ticket.city}` : ''}
              </p>
            </div>

            <dl className="w36-pass__grid">
              <div>
                <dt>FECHA</dt>
                <dd>{dateLabel}</dd>
              </div>
              <div>
                <dt>HORA</dt>
                <dd>{timeLabel}</dd>
              </div>
              <div>
                <dt>SECTOR</dt>
                <dd>{displayTier(ticket.zoneName)}</dd>
              </div>
              {gate ? (
                <div>
                  <dt>ACCESO</dt>
                  <dd>{gate}</dd>
                </div>
              ) : (
                <div>
                  <dt>TITULAR</dt>
                  <dd>{publicLabel(ticket.holderName)}</dd>
                </div>
              )}
            </dl>

            <div className="w36-pass__meta-foot">
              {gate && (
                <span>
                  Titular: <strong>{publicLabel(ticket.holderName)}</strong>
                </span>
              )}
              <span>
                Importe: <strong>{ticket.pricePaid === 0 ? 'Ingreso libre' : formatPrice(ticket.pricePaid)}</strong>
              </span>
              <code className="ticket-id">{ticketReference(ticket.ticketId)}</code>
            </div>
          </div>
        </div>

        <div className="w36-pass__perforation" aria-hidden="true">
          <span className="w36-pass__notch w36-pass__notch--left" />
          <span className="w36-pass__dash" />
          <span className="w36-pass__notch w36-pass__notch--right" />
        </div>

        {/* Sección de validación QR: 100% plana, alto contraste #000/#fff, sin overlays ni distorsiones */}
        <div className="digital-ticket__access w36-pass__validation">
          <button
            type="button"
            className="qr-open w36-pass__qr-trigger"
            onClick={onQr}
            aria-label="Ampliar QR"
          >
            <div className="w36-pass__qr-plate">
              <TicketQr ticket={ticket} />
            </div>
            <span className="w36-pass__qr-cta">Ampliar QR ↗</span>
          </button>

          <div className="w36-pass__validation-copy">
            <strong>{coreEnabled ? 'Validación en puerta · Ed25519' : 'Pase digital · QR protegido'}</strong>
            <p>
              {coreEnabled
                ? 'Presenta este código en AFORO Access. Mantiene contraste negro sobre blanco sin distorsiones.'
                : 'Zona QR plana sin distorsiones ni reflejos. Simulación académica sin validez de ingreso real.'}
            </p>
            <code className="w36-pass__validation-id">{ticketReference(ticket.ticketId)}</code>
          </div>
        </div>
      </article>

      <div className="wallet-actions w36-pass__actions">
        <button type="button" className="btn btn--ghost w36-action-qr" onClick={onQr}>
          Ampliar QR
        </button>
        <button type="button" className="btn btn--accent w36-action-download" disabled={downloading} onClick={() => void download()}>
          {downloading ? 'Preparando…' : 'Descargar boleto · SVG'}
        </button>
        <button type="button" className="btn btn--ghost w36-action-print" onClick={() => window.print()}>
          Imprimir boleto
        </button>
        <div className="w36-pass__secondary-links">
          {event ? (
            <Link className="link-btn" to={`/eventos/${event.slug}`} onClick={onClose}>
              Ver evento →
            </Link>
          ) : (
            <span className="wallet-muted">Evento fuera del catálogo actual</span>
          )}
          <button type="button" className="link-btn" onClick={onDelete}>
            {coreEnabled ? 'Ocultar de la vista' : 'Eliminar pase local'}
          </button>
        </div>
      </div>
      {notice && (
        <p role="status" className="wallet-muted">
          {notice}
        </p>
      )}
      {image && <PhotoCredit image={image} />}
    </div>
  );
}

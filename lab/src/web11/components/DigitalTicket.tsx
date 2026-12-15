import { publicLabel, ticketReference } from '../lib/presentation';
import { useMemo, useState, type CSSProperties, type PointerEvent } from 'react';
import type { AforoEvent } from '../data/events';
import type { WalletTicket } from '../lib/commerce/contracts';
import { qrGeometry, ticketSvg } from '../lib/commerce/qr';
import { ticketToken, ticketEvent, ticketState } from '../lib/commerce/wallet';
import { getExperienceTheme } from '../lib/experience-themes';
import { formatPrice } from '../lib/format';
import { displayTier } from '../lib/venue';
import { Link } from '../router';
import { Photo, PhotoCredit } from './Photo';

/** Bloque QR inmutable: fondo #ffffff puro, módulos #000000 puros, quiet zone intacto, sin filtros ni tilt 3D. */
export function TicketQr({ ticket, large = false }: { ticket: WalletTicket; large?: boolean }) {
  const geometry = useMemo(() => qrGeometry(ticketToken(ticket)), [ticket.ticketId, ticket.demoToken]);
  return (
    <svg
      className={`ticket-qr ${large ? 'is-large' : ''}`}
      viewBox={`0 0 ${geometry.size} ${geometry.size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="QR de identificador DEMO; sin validez de ingreso"
    >
      <rect width={geometry.size} height={geometry.size} fill="#ffffff" />
      <path d={geometry.path} fill="#000000" />
    </svg>
  );
}

export function DigitalTicket({
  ticket,
  events,
  onQr,
  onDelete,
  onClose,
}: {
  ticket: WalletTicket;
  events: AforoEvent[];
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

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    e.currentTarget.style.setProperty('--pass-x', x.toFixed(3));
    e.currentTarget.style.setProperty('--pass-y', y.toFixed(3));
  };

  const onLeave = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty('--pass-x', '0');
    e.currentTarget.style.setProperty('--pass-y', '0');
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
      const url = URL.createObjectURL(
        new Blob([ticketSvg({ ...ticket, image }, imageData)], { type: 'image/svg+xml;charset=utf-8' }),
      );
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
    <div className="digital-ticket-wrap w11-wallet-wrap" data-identity={theme.identity} style={cardStyle}>
      {/* Tarjeta coleccionable 3D con reflejo holográfico cursor-reactivo (parte artística separada del bloque QR) */}
      <article className="digital-ticket w11-ticket">
        <div className="w11-ticket__stage" onPointerMove={onMove} onPointerLeave={onLeave}>
          <div className="w11-ticket__card3d">
            <div className="w11-ticket__foil" aria-hidden="true" />
            <div className="w11-ticket__top">
              <span className="w11-ticket__brand">AFORO / WALLET</span>
              <span className="w11-ticket__seal">{theme.seal}</span>
            </div>

            <div className="digital-ticket__photo w11-ticket__photo">
              {image ? (
                <Photo image={image} eager />
              ) : (
                <div className="ticket-archive-art">
                  <span>AFORO</span>
                  <small>ARCHIVO DE EXPERIENCIAS</small>
                </div>
              )}
              <div className="digital-ticket__photo-title">
                <span>{theme.label}</span>
                <h3>{publicLabel(ticket.artist)}</h3>
              </div>
            </div>

            <div className="digital-ticket__body w11-ticket__body">
              <span className="wallet-state">{publicLabel(ticketState(ticket, events, Date.now()))}</span>
              <p className="ticket-event-title">{publicLabel(ticket.eventTitle)}</p>
              <dl>
                <div><dt>FECHA Y HORA</dt><dd>{ticket.dateFormatted}</dd></div>
                <div><dt>CIUDAD / RECINTO</dt><dd>{ticket.city} · {publicLabel(ticket.venue)}</dd></div>
                <div><dt>SECTOR</dt><dd>{displayTier(ticket.zoneName)}</dd></div>
                <div><dt>TITULAR</dt><dd>{publicLabel(ticket.holderName)}</dd></div>
              </dl>
              <code className="ticket-id">{ticketReference(ticket.ticketId)}</code>
            </div>
          </div>
        </div>

        <div className="ticket-perforation" aria-hidden="true" />

        {/* Zona de acceso QR completamente plana, sin transformaciones 3D, sin reflejos ni blend-mode */}
        <div className="digital-ticket__access w11-ticket__qr-safe">
          <button className="qr-open" onClick={onQr} aria-label="Ampliar QR">
            <TicketQr ticket={ticket} />
            <span>Ampliar QR ↗</span>
          </button>
          <div>
            <strong>Pase coleccionable · QR protegido</strong>
            <p>Una entrada · {ticket.pricePaid === 0 ? 'Ingreso libre' : formatPrice(ticket.pricePaid)}</p>
            <small>
              Zona QR libre de distorsión y reflejos.<br />
              Simulación académica · Sin validez de ingreso.
            </small>
          </div>
        </div>
      </article>

      <div className="wallet-actions">
        <button className="btn btn--accent" disabled={downloading} onClick={() => void download()}>
          {downloading ? 'Preparando…' : 'Descargar boleto · SVG'}
        </button>
        {event ? (
          <Link className="link-btn" to={`/eventos/${event.slug}`} onClick={onClose}>
            Ver evento →
          </Link>
        ) : (
          <span className="wallet-muted">Evento fuera del catálogo actual</span>
        )}
        <button className="link-btn" onClick={onDelete}>
          Eliminar pase local
        </button>
      </div>
      {notice && <p role="status" className="wallet-muted">{notice}</p>}
      {image && <PhotoCredit image={image} />}
    </div>
  );
}

import { validatedEventField } from "./eventProposal";
import type { CSSProperties } from "react";
import { EventImage } from "./media";
import { useState } from "react";
import {
  MoreHorizontal,
  MapPin,
  CalendarDays,
  ChevronRight,
  Copy,
  Pencil,
  Check,
} from "lucide-react";
import type { EventData } from "./models";
import { money, number, dateLabel } from "./data";

export function Poster({
  event,
  compact = false,
  eager = false,
}: {
  event: EventData;
  compact?: boolean;
  eager?:boolean;
}) {
  return (
    <div data-cover-id={event.id} className={`photo-poster ${compact ? "is-mini" : ""}`}>
      <EventImage eager={eager} event={event} kind={compact ? "thumbnail" : "cover"} />
      {!compact && <strong>{event.name}</strong>}
    </div>
  );
}

export function Status({ status }: { status: string }) {
  return (
    <span className={`status ${status === "En venta" ? "live" : "draft"}`}>
      <i />
      {status}
    </span>
  );
}
export function Progress({ value }: { value: number }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Ocupación"
    >
      <span style={{ width: `${value}%` }} />
    </div>
  );
}
export function EventCard({
  eager=false,
  event,
  onOpen,
  onDuplicate,
}: {
  event: EventData;
  eager?:boolean;
  onOpen: () => void;
  onDuplicate: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const slogan = validatedEventField(event, "slogan");
  const accent = validatedEventField(event, "accentColor", validatedEventField(event, "primaryColor"));
  const font = validatedEventField(event, "typography");
  const cardStyle = { "--event-card-accent": accent || undefined, "--event-card-font": font || undefined } as CSSProperties;
  return (
    <article className={event.identity ? "event-card ai-event-card" : "event-card"} style={cardStyle}>
      <button
        className="poster-button"
        onClick={onOpen}
        aria-label={`Administrar ${event.name}`}
      >
        <Poster event={event} eager={eager}/>
        <div className="poster-status">
          <Status status={event.status} />
        </div>
        <div className="date-tile">
          <strong>{event.day}</strong>
          {event.month}
        </div>
      </button>
      <div className="card-content">
        {slogan && <p className="ai-card-slogan">{slogan}</p>}
        <div className="card-title">
          <button onClick={onOpen}>{event.name}</button>
          <div className="menu-anchor">
            <button
              className="icon-button"
              aria-label={`Opciones de ${event.name}`}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <MoreHorizontal size={19} />
            </button>
            {menu && (
              <>
                <button
                  className="menu-backdrop"
                  aria-label="Cerrar menú"
                  onClick={() => setMenu(false)}
                />
                <div className="context-menu">
                  <button
                    onClick={() => {
                      onOpen();
                      setMenu(false);
                    }}
                  >
                    <Pencil size={15} /> Administrar evento
                  </button>
                  <button
                    onClick={() => {
                      onDuplicate();
                      setMenu(false);
                    }}
                  >
                    <Copy size={15} /> Duplicar como borrador
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        <p className="location">
          <MapPin size={13} />
          {event.place}
        </p>
        <div className="card-stats">
          <span>
            {event.status === "Borrador"
              ? "Configuración"
              : `${number(event.sold)} / ${number(event.capacity)} entradas`}
            <b>
              {event.status === "Borrador"
                ? "75 %"
                : `${Math.round((event.sold / event.capacity) * 100)} %`}
            </b>
          </span>
          <Progress
            value={
              event.status === "Borrador"
                ? 75
                : (event.sold / event.capacity) * 100
            }
          />
        </div>
        <div className="card-bottom">
          <span>
            {event.status === "Borrador"
              ? "Todo listo para el siguiente paso"
              : money(event.revenue)}
          </span>
          <button onClick={onOpen} aria-label={`Abrir ${event.name}`}>
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}
export function Empty({ reset }: { reset: () => void }) {
  return (
    <div className="empty">
      <CalendarDays size={36} />
      <h3>No encontramos eventos</h3>
      <p>Prueba con otro nombre, ciudad o estado.</p>
      <button className="secondary" onClick={reset}>
        Limpiar filtros
      </button>
    </div>
  );
}
export function Info({ event }: { event: EventData }) {
  return (
    <div className="event-info">
      <span>
        <CalendarDays size={16} />
        {dateLabel(event.date)}
      </span>
      <span>
        <MapPin size={16} />
        {event.place}
      </span>
    </div>
  );
}
export function CheckItem({ children }: { children: React.ReactNode }) {
  return (
    <span className="check-item">
      <Check size={15} />
      {children}
    </span>
  );
}

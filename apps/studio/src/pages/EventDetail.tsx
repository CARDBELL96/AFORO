import { useCoverFlight } from "../lib/motion";
import { LocationSummary } from "./LocationPicker";
import { validatedEventField } from "../eventProposal";
import { ChevronLeft, Download, Pencil, Eye, ArrowRight } from "lucide-react";
import { money, number } from "../data";
import type { EventData } from "../models";
import { Poster, Status, Info } from "../components";
import { EventImage } from "../media";
import { Insights } from "./Insights";
import SalesAnalytics from "./SalesAnalytics";
import { inventoryFor, ledgerFor } from "../ledger";
import { useMemo } from "react";
import VenueDesigner from "./VenueDesigner";

type Props = {
  origin?:DOMRect;
  current: EventData;
  go: (page: "inicio" | "eventos" | "detalle", id?: string) => void;
  download: () => void;
  tab: string;
  setTab: (value: string) => void;
  onEdit: () => void;
  onPreview: () => void;
  stateControl: React.ReactNode;
  connected?:boolean;
};
const tabs = [
  "Resumen",
  "Recinto y sectores",
  "Ventas",
  "Entradas",
  "Accesos",
  "Configuración",
];
export default function EventDetail({
  origin,
  current,
  go,
  download,
  tab,
  setTab,
  onEdit,
  onPreview,
  stateControl,
  connected,
}: Props) {
  const flight=useCoverFlight(current.id,origin);
  const inventory = inventoryFor(current);
  const reserved = inventory.reduce((sum, item) => sum + item.held, 0);
  const orders = useMemo(
    () =>
      ledgerFor([current])
        .filter((row) => row.state === "Pagado")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [current],
  );
  return (
    <>
      <button className="back-button" onClick={() => go("eventos")}>
        <ChevronLeft size={16} /> Biblioteca de eventos
      </button>
      <header className="event-workspace-hero">
        <EventImage
          event={current}
          kind="banner"
          className="event-banner-image"
        />
        <div className="event-hero-content">
          <div ref={flight} className="detail-poster">
            <Poster eager event={current} />
          </div>
          <div>
            <Status status={current.status} />
            <h1>{current.name}</h1>
            {validatedEventField(current, "slogan") && <p>{validatedEventField(current, "slogan")}</p>}
            <Info event={current} />
            {current.time && <p>{current.time} · Hora local</p>}
          </div>
        </div>
        <div className="event-hero-actions">
          <button className="primary" onClick={onEdit}>
            <Pencil size={16} /> Editar evento
          </button>
          <button className="secondary" onClick={onPreview}>
            <Eye size={16} /> Vista previa
          </button>
          <button className="secondary" onClick={download}>
            <Download size={16} /> Reporte
          </button>
        </div>
      </header>
      {current.location && <LocationSummary location={current.location} />}
      <nav
        className="event-tabs detail-tabs"
        aria-label="Administración del evento"
      >
        {tabs.map((name) => (
          <button
            key={name}
            aria-current={tab === name ? "page" : undefined}
            className={tab === name ? "selected" : ""}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      {tab === "Resumen" && (
        <>
          <div className="ops-metrics">
            {[
              ["Ingresos brutos", money(current.revenue)],
              [
                "Ocupación comercial",
                Math.round((current.sold / current.capacity) * 100) + " %",
              ],
              ["Reservas activas", number(reserved)],
              [
                "Disponibles",
                number(current.capacity - current.sold - reserved),
              ],
            ].map(([name, value]) => (
              <div key={name}>
                <small>{name}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="event-overview">
            <section className="beta-panel">
              <div className="ops-heading">
                <h2>Inventario por sectores</h2>
                <button
                  className="text-button"
                  onClick={() => setTab("Recinto y sectores")}
                >
                  Ver recinto <ArrowRight size={14} />
                </button>
              </div>
              {inventory.map((item) => (
                <div className="inventory-line" key={item.name}>
                  <div>
                    <i
                      className="sector-swatch"
                      style={{ background: item.color }}
                    />
                    {item.name}
                    <strong>
                      {number(item.issued)} / {number(item.capacity)}
                    </strong>
                  </div>
                  <progress
                    max={Math.max(1, item.capacity)}
                    value={item.issued}
                    aria-label={item.name}
                  />
                  <small>
                    {number(item.available)} disponibles · {item.held}{" "}
                    reservadas
                  </small>
                </div>
              ))}
            </section>
            <section className="beta-panel">
              <div className="ops-heading">
                <h2>Actividad comercial</h2>
                <button
                  className="text-button"
                  onClick={() => setTab("Ventas")}
                >
                  Ver evolución <ArrowRight size={14} />
                </button>
              </div>
              {orders.length ? (
                <ul className="activity-feed">
                  {orders.slice(0, 4).map((order) => (
                    <li key={order.id}>
                      <span className="sector-swatch" />
                      <div>
                        <strong>
                          {order.qty}{" "}
                          {order.qty === 1
                            ? "entrada emitida"
                            : "entradas emitidas"}{" "}
                          · {order.sector}
                        </strong>
                        <small>
                          Orden DEMO {order.id} · {order.date}
                        </small>
                      </div>
                      <b>{money(order.amount)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Este evento aún no registra ventas.</p>
              )}
            </section>
          </div>
        </>
      )}
      {tab === "Recinto y sectores" && (
        <>
          <div className="beta-actions">
            <button
              className="primary"
              onClick={() => {
                location.hash = "editar/" + current.id + "/recinto";
              }}
            >
              Abrir diseñador
            </button>
          </div>
          <VenueDesigner event={current} />
        </>
      )}
      {tab === "Ventas" && <SalesAnalytics events={[current]} />}
      {!connected && (tab === "Entradas" || tab === "Accesos") && (
        <Insights key={tab} section={tab} events={[current]} />
      )}
      {connected && tab==="Entradas" && <p>{current.sold} entradas vendidas en compras simuladas.</p>}
      {connected && tab==="Accesos" && <p>{current.connectedAttendance?.accepted??0} admisiones confirmadas ·
        {current.connectedAttendance?.rejected??0} reintentos sobre entradas usadas.</p>}
      {tab === "Configuración" && (
        <section className="beta-panel">
          <h2>Publicación y datos del evento</h2>
          <p>
            {current.description ||
              "Completa la información general desde el asistente."}
          </p>
          <div className="beta-actions">
            {stateControl}
            <button className="secondary" onClick={onEdit}>
              Abrir asistente
            </button>
          </div>
        </section>
      )}
    </>
  );
}

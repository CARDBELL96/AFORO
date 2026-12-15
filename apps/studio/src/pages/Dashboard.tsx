import { ledgerFor, reservedFor } from "../ledger";
import { EventImage } from "../media";
import { useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Plus,
  Ticket,
  TrendingUp,
} from "lucide-react";
import { dateLabel, money, number, organizer } from "../data";
import type { EventData } from "../models";
import { Poster, Status, Progress, EventCard } from "../components";
type Navigate = (page: "inicio" | "eventos" | "detalle", id?: string) => void;

type Props = {
  events: EventData[];
  period: string;
  setPeriod: (v: string) => void;
  total: number;
  sold: number;
  go: Navigate;
  setModal: (v: "create") => void;
  duplicate: (e: EventData) => void;
  accountName?: string;
};
export default function Dashboard({
  events,
  period,
  setPeriod,
  total,
  sold,
  go,
  setModal,
  duplicate,
  accountName,
}: Props) {
  const firstName = (accountName || "").trim().split(/\s+/)[0] || organizer.firstName;
  const [table, setTable] = useState(false);
  const upcoming = [...events]
    .filter((e) => !["Cancelado", "Finalizado"].includes(e.status))
    .sort((a, b) => a.date.localeCompare(b.date));
  const featured = upcoming.find((e) => e.status !== "Borrador") ?? events[0];
  const draft = upcoming.find((e) => e.status === "Borrador");
  const recent = ledgerFor(events).filter(row=>row.state==="Pagado").sort((a,b)=>b.date.localeCompare(a.date))[0];
  const occupancy = Math.round((100 * featured.sold) / featured.capacity);
  const months = [...new Set(events.map((e) => e.date.slice(0, 7)).filter(Boolean))].sort();
  const periodEvents =
    period === "Todos los eventos"
      ? events
      : events.filter((e) => e.date.startsWith(period));
  const revenueValue=period==="Todos los eventos"?total:periodEvents.reduce((sum,e)=>sum+e.revenue,0);
  const soldValue=period==="Todos los eventos"?sold:periodEvents.reduce((sum,e)=>sum+e.sold,0);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TU ESCENARIO DE CONTROL</div>
          <h1>
            Hagamos que suceda, {firstName}<span>.</span>
          </h1>
          <p>Todo lo que necesitas para tu próxima gran experiencia.</p>
        </div>
        <button className="primary" onClick={() => setModal("create")}>
          <Plus size={17} />
          Crear evento
        </button>
      </div>
      <div className="overview-heading">
        <h2>El pulso de tus eventos</h2>
        <label className="period-select">
          <CalendarDays size={14} />
          <select
            aria-label="Periodo de métricas"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option>Todos los eventos</option>
            {months.map((month) => (
              <option key={month} value={month}>
                {new Date(month + "-15T12:00:00").toLocaleDateString("es-PE", {
                  month: "long",
                  year: "numeric",
                })}
              </option>
            ))}
          </select>
          <ChevronDown size={13} />
        </label>
      </div>
      <div className="metrics-strip">
        <div>
          <span>
            Ingresos totales <TrendingUp size={15} />
          </span>
          <strong key={revenueValue}>{money(revenueValue)}
          </strong>
          <small>
            <span className="positive">Venta activa</span> · importes brutos
            simulados
          </small>
        </div>
        <div>
          <span>
            Entradas vendidas <Ticket size={15} />
          </span>
          <strong key={soldValue}>{number(soldValue)}
            <em>entradas</em>
          </strong>
          <small>Personas que ya tienen un lugar</small>
        </div>
        <div>
          <span>
            En el radar <Activity size={15} />
          </span>
          <strong>
            {periodEvents.filter((e) => e.status === "En venta").length}
            <em>eventos en venta</em>
          </strong>
          <small>
            <span className="draft-dot" />
            {periodEvents.filter((e) => e.status === "Borrador").length}{" "}
            borrador esperando salir al escenario
          </small>
        </div>
        <div>
          <span>Aforo disponible</span>
          <strong>
            {number(
              periodEvents.reduce((sum, e) => sum + e.capacity - e.sold - reservedFor(e), 0),
            )}
          </strong>
          <small>Plazas en los eventos del periodo</small>
        </div>
      </div>
      <div className="spotlight-grid">
        <section className="spotlight">
          <EventImage
            event={featured}
            kind="banner"
            className="event-banner-image"
          />
          <div className="spotlight-copy">
            <span className="eyebrow">
              <span className="live-dot" />
              EVENTO DESTACADO
            </span>
            <h2>{featured.name}</h2>
            <p>
              <CalendarDays size={14} />
              {dateLabel(featured.date)}
            </p>
            <div className="spotlight-sales">
              <strong>
                {number(featured.sold)} <small>entradas vendidas</small>
              </strong>
              <span>{occupancy} % del aforo</span>
            </div>
            <Progress value={occupancy} />
            <button
              className="light-button"
              onClick={() => go("detalle", featured.id)}
            >
              Administrar evento
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="spotlight-poster">
            <Poster event={featured} />
          </div>
        </section>
        {draft ? (
          <section className="continue-card">
            <div className="continue-top">
              <span className="eyebrow">QUE NO SE QUEDE EN UNA IDEA</span>
              <span className="edit-square">
                <Ticket size={19} />
              </span>
            </div>
            <h3>
              El próximo escenario
              <br />
              lo estás creando tú.
            </h3>
            <div className="draft-preview">
              <div className="draft-thumbnail">
                <Poster event={draft} compact />
              </div>
              <div>
                <h4>{draft.name}</h4>
                <p>
                  {dateLabel(draft.date)} · {draft.place}
                </p>
                <Status status="Borrador" />
              </div>
            </div>
            <div className="continue-progress">
              <span>Configuración del evento</span>
              <b>75 %</b>
            </div>
            <Progress value={75} />
            <button
              className="secondary"
              onClick={() => (location.hash = "editar/" + draft.id)}
            >
              Continuar configuración
              <ChevronRight size={16} />
            </button>
          </section>
        ) : (
          <section className="continue-card">
            <h3>Borradores al día</h3>
            <button className="secondary" onClick={() => setModal("create")}>
              Crear evento
            </button>
          </section>
        )}
      </div>
      <div className="section-heading">
        <div>
          <h2>Lo que viene</h2>
        </div>
        <button className="text-button" onClick={() => go("eventos")}>
          Ver todos los eventos
          <ChevronRight size={15} />
        </button>
      </div>
      <div className="beta-actions">
        <button className="secondary" onClick={() => setTable(!table)}>
          {table ? "Ver cuadrícula" : "Ver tabla"}
        </button>
        <button
          className="secondary"
          onClick={() => {
            location.hash = "operaciones/ventas";
          }}
        >
          Consultar ventas
        </button>
      </div>
      {table ? (
        <div className="table-wrap beta-panel">
          <table>
            <thead>
              <tr>
                <th>Evento</th>
                <th>Estado</th>
                <th>Vendidas</th>
                <th>Ocupación</th>
                <th>Ingresos</th>
              </tr>
            </thead>
            <tbody>
              {[...events]
                .sort((a, b) => b.revenue - a.revenue)
                .map((e) => (
                  <tr key={e.id}>
                    <td>
                      <button onClick={() => go("detalle", e.id)}>
                        {e.name}
                      </button>
                    </td>
                    <td>{e.status}</td>
                    <td>{number(e.sold)}</td>
                    <td>{Math.round((e.sold / e.capacity) * 100)} %</td>
                    <td>{money(e.revenue)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="event-grid dashboard-grid">
          {upcoming.slice(0, 4).map((e) => (
            <EventCard
              key={e.id}
              event={e}
              onOpen={() => go("detalle", e.id)}
              onDuplicate={() => duplicate(e)}
            />
          ))}
        </div>
      )}
      {recent && <section className="activity-strip">
        <span className="activity-icon">
          <Activity size={17} />
        </span>
        <div>
          <b>Última orden de muestra</b>
          <span>
            {recent.event} · {recent.qty} entradas · {recent.sector}
          </span>
        </div>
        <strong>{money(recent.amount)}</strong>
        <small>{recent.date} · DEMO</small>
      </section>}
    </>
  );
}

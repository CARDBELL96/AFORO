import { useState } from "react";
import { statuses } from "../demo";
import type React from "react";
import {
  AudioLines,
  ChevronRight,
  Command,
  Grid2X2,
  List,
  Plus,
  Search,
} from "lucide-react";
import { money, number, dateLabel } from "../data";
import type { EventData } from "../models";
import { Poster, Status, Progress, EventCard, Empty } from "../components";
type Navigate = (page: "inicio" | "eventos" | "detalle", id?: string) => void;

type Props = {
  events: EventData[];
  filter: string;
  setFilter: (v: string) => void;
  query: string;
  setQuery: (v: string) => void;
  view: string;
  setView: (v: string) => void;
  visible: EventData[];
  searchRef: React.RefObject<HTMLInputElement | null>;
  go: Navigate;
  setModal: (v: "create") => void;
  duplicate: (e: EventData) => void;
};
export default function Events({
  events,
  filter,
  setFilter,
  query,
  setQuery,
  view,
  setView,
  visible,
  searchRef,
  go,
  setModal,
  duplicate,
}: Props) {
  const [sort, setSort] = useState("fecha");
  const sorted = [...visible].sort((a, b) =>
    sort === "ingresos"
      ? b.revenue - a.revenue
      : sort === "nombre"
        ? a.name.localeCompare(b.name, "es")
        : a.date.localeCompare(b.date),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">DE LA IDEA AL ESCENARIO</div>
          <h1>
            Mis eventos<span>.</span>
          </h1>
          <p>Cada evento, una historia. Aquí tienes el control de todas.</p>
        </div>
        <button className="primary" onClick={() => setModal("create")}>
          <Plus size={17} />
          Crear evento
        </button>
      </div>
      <div className="event-tabs">
        {["Todos", ...statuses].map((f) => (
          <button
            key={f}
            className={filter === f ? "selected" : ""}
            onClick={() => setFilter(f)}
          >
            {f}
            <span>
              {f === "Todos"
                ? events.length
                : events.filter((e) => e.status === f).length}
            </span>
          </button>
        ))}
      </div>
      <div className="filter-toolbar">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Buscar eventos"
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por evento o ciudad…"
          />
          <kbd>
            <Command size={11} /> K
          </kbd>
        </label>
        <select
          aria-label="Ordenar eventos"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="fecha">Fecha</option>
          <option value="ingresos">Ingresos</option>
          <option value="nombre">Nombre</option>
        </select>
        <span className="result-count">{visible.length} eventos</span>
        <div className="view-switch">
          <button
            aria-label="Vista cuadrícula"
            aria-pressed={view === "grid"}
            className={view === "grid" ? "selected" : ""}
            onClick={() => setView("grid")}
          >
            <Grid2X2 size={18} />
          </button>
          <button
            aria-label="Vista listado"
            aria-pressed={view === "list"}
            className={view === "list" ? "selected" : ""}
            onClick={() => setView("list")}
          >
            <List size={19} />
          </button>
        </div>
      </div>
      {!visible.length ? (
        <Empty
          reset={() => {
            setQuery("");
            setFilter("Todos");
          }}
        />
      ) : view === "grid" ? (
        <div className="event-grid management-grid">
          {sorted.map((e) => (
            <EventCard
              key={e.id}
              event={e}
              onOpen={() => go("detalle", e.id)}
              onDuplicate={() => duplicate(e)}
            />
          ))}
        </div>
      ) : (
        <div className="table-wrap event-list">
          <table>
            <thead>
              <tr>
                <th>Evento</th>
                <th>Estado</th>
                <th>Entradas / aforo</th>
                <th>Ingresos</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.map((e) => (
                <tr key={e.id}>
                  <td>
                    <button
                      className="list-event"
                      onClick={() => go("detalle", e.id)}
                    >
                      <div className="list-poster">
                        <Poster event={e} compact />
                      </div>
                      <span>
                        <b>{e.name}</b>
                        <small>
                          {dateLabel(e.date)} · {e.place}
                        </small>
                      </span>
                    </button>
                  </td>
                  <td>
                    <Status status={e.status} />
                  </td>
                  <td>
                    {number(e.sold)}{" "}
                    <span className="muted">/ {number(e.capacity)}</span>
                    <Progress value={(e.sold / e.capacity) * 100} />
                  </td>
                  <td>{money(e.revenue)}</td>
                  <td>
                    <button
                      className="icon-button"
                      aria-label={`Abrir ${e.name}`}
                      onClick={() => go("detalle", e.id)}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="collection-note">
        <AudioLines size={18} />
        <span>Grandes experiencias. Todos los detalles bajo control.</span>
        <span>AFORO STUDIO</span>
      </div>
    </>
  );
}

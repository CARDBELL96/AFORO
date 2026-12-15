import { useEffect, useMemo, useState } from "react";
import { statuses } from "../demo";
import type React from "react";
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Command,
  Grid2X2,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import { money, number, dateLabel } from "../data";
import type { EventData } from "../models";
import { Poster, Status, Progress, EventCard, Empty } from "../components";
import { StudioSectionSkeleton } from "../components/StudioSectionSkeleton";
import {
  extractCategory,
  extractCity,
  extractVenueName,
  filterAndSortEvents,
  paginateItems,
  type EventsCatalogFilters,
} from "../lib/events-catalog";

type Navigate = (page: "inicio" | "eventos" | "detalle", id?: string) => void;

type Props = {
  events: EventData[];
  filter: string;
  setFilter: (v: string) => void;
  query: string;
  setQuery: (v: string) => void;
  view: string;
  setView: (v: string) => void;
  visible?: EventData[];
  searchRef: React.RefObject<HTMLInputElement | null>;
  go: Navigate;
  setModal: (v: "create") => void;
  duplicate: (e: EventData) => void;
  loading?: boolean;
  error?: string;
  onRefresh?: () => void;
};

export default function Events({
  events,
  filter,
  setFilter,
  query,
  setQuery,
  view,
  setView,
  searchRef,
  go,
  setModal,
  duplicate,
  loading = false,
  error = "",
  onRefresh,
}: Props) {
  const [sort, setSort] = useState<EventsCatalogFilters["sort"]>("fecha");
  const [month, setMonth] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [venue, setVenue] = useState("");
  const [page, setPage] = useState(1);

  const months = useMemo(
    () => [...new Set(events.map((e) => e.date?.slice(0, 7)).filter(Boolean))].sort(),
    [events],
  );
  const categories = useMemo(
    () => [...new Set(events.map(extractCategory).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [events],
  );
  const cities = useMemo(
    () => [...new Set(events.map(extractCity).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [events],
  );
  const venues = useMemo(
    () => [...new Set(events.map(extractVenueName).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [events],
  );

  const filtered = useMemo(
    () =>
      filterAndSortEvents(events, {
        status: filter,
        query,
        month,
        category,
        city,
        venue,
        sort,
      }),
    [events, filter, query, month, category, city, venue, sort],
  );

  const pageSize = view === "grid" ? 9 : 10;
  const paged = useMemo(
    () => paginateItems(filtered, page, pageSize),
    [filtered, page, pageSize],
  );

  useEffect(() => {
    setPage(1);
  }, [filter, query, month, category, city, venue, sort, view]);

  const hasActiveFilters = Boolean(
    filter !== "Todos" || query.trim() || month || category || city || venue,
  );

  const resetAll = () => {
    setFilter("Todos");
    setQuery("");
    setMonth("");
    setCategory("");
    setCity("");
    setVenue("");
    setSort("fecha");
    setPage(1);
  };

  return (
    <div className="studio-view-stage">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CATÁLOGO DE LA ORGANIZACIÓN</div>
          <h1>
            Mis eventos<span>.</span>
          </h1>
          <p>
            {events.length} eventos registrados en tu espacio de trabajo. Filtra, ordena y administra su ciclo de vida.
          </p>
        </div>
        <div className="s2-events-toolbar-actions">
          {onRefresh && (
            <button
              type="button"
              className="secondary"
              onClick={onRefresh}
              disabled={loading}
              title="Actualizar eventos desde API Core"
            >
              <RefreshCw size={15} strokeWidth={1.85} aria-hidden="true" />
              {loading ? "Actualizando…" : "Actualizar"}
            </button>
          )}
          <button type="button" className="primary" onClick={() => setModal("create")}>
            <Plus size={17} strokeWidth={2} aria-hidden="true" />
            Crear evento
          </button>
        </div>
      </div>

      <div className="event-tabs" role="tablist" aria-label="Filtrar por estado">
        {["Todos", ...statuses].map((f) => {
          const count =
            f === "Todos"
              ? events.length
              : events.filter((e) => e.status === f).length;
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              className={filter === f ? "selected" : ""}
              onClick={() => setFilter(f)}
            >
              {f}
              <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="s2-events-filters" role="region" aria-label="Filtros de eventos">
        <label className="search">
          <Search size={16} strokeWidth={1.85} aria-hidden="true" />
          <input
            aria-label="Buscar eventos"
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, ciudad o recinto…"
          />
          <kbd>
            <Command size={11} aria-hidden="true" /> K
          </kbd>
        </label>

        <select
          aria-label="Filtrar por mes"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        >
          <option value="">Todas las fechas</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {new Date(m + "-15T12:00:00").toLocaleDateString("es-PE", {
                month: "short",
                year: "numeric",
              })}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por género o categoría"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Todos los géneros</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por ciudad"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        >
          <option value="">Todas las ciudades</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por recinto"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
        >
          <option value="">Todos los recintos</option>
          {venues.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>

        <select
          aria-label="Ordenar eventos"
          value={sort}
          onChange={(e) => setSort(e.target.value as EventsCatalogFilters["sort"])}
        >
          <option value="fecha">Orden: Fecha</option>
          <option value="ingresos">Orden: Ingresos</option>
          <option value="ocupacion">Orden: Ocupación</option>
          <option value="nombre">Orden: Nombre (A–Z)</option>
        </select>
      </div>

      <div className="s2-events-toolbar-meta">
        <span>
          Mostrando <strong>{paged.totalItems}</strong> de <strong>{events.length}</strong> eventos
          {paged.totalPages > 1 ? ` · Página ${paged.page} de ${paged.totalPages}` : ""}
        </span>
        <div className="s2-events-toolbar-actions">
          {hasActiveFilters && (
            <button type="button" className="s2-chip-reset" onClick={resetAll}>
              <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
              Limpiar filtros
            </button>
          )}
          <div className="view-switch" role="group" aria-label="Tipo de vista">
            <button
              type="button"
              aria-label="Vista cuadrícula"
              title="Vista cuadrícula"
              aria-pressed={view === "grid"}
              className={view === "grid" ? "selected" : ""}
              onClick={() => setView("grid")}
            >
              <Grid2X2 size={17} strokeWidth={1.85} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Vista tabla"
              title="Vista tabla"
              aria-pressed={view === "list"}
              className={view === "list" ? "selected" : ""}
              onClick={() => setView("list")}
            >
              <List size={17} strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="s2-error-summary" role="alert">
          <strong>No pudimos sincronizar la lista de eventos.</strong>
          <p>{error}</p>
          {onRefresh && (
            <button type="button" onClick={onRefresh}>
              Reintentar ahora
            </button>
          )}
        </div>
      )}

      {loading && !events.length ? (
        <StudioSectionSkeleton kind="cards" />
      ) : !paged.slice.length ? (
        <Empty reset={resetAll} />
      ) : view === "grid" ? (
        <div className="event-grid management-grid s2-compact-grid">
          {paged.slice.map((e,index) => (
            <EventCard eager={index<3}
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
                <th aria-label="Abrir" />
              </tr>
            </thead>
            <tbody>
              {paged.slice.map((e) => (
                <tr key={e.id}>
                  <td>
                    <button
                      type="button"
                      className="list-event"
                      onClick={() => go("detalle", e.id)}
                    >
                      <div className="list-poster s2-list-poster">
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
                    <Progress value={e.capacity > 0 ? (e.sold / e.capacity) * 100 : 0} />
                  </td>
                  <td>{money(e.revenue)}</td>
                  <td>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Abrir ${e.name}`}
                      onClick={() => go("detalle", e.id)}
                    >
                      <ChevronRight size={17} strokeWidth={1.85} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {paged.totalPages > 1 && (
        <nav className="s2-pagination" aria-label="Paginación de eventos">
          <span>
            Mostrando {paged.startIndex + 1}–{paged.endIndex} de {paged.totalItems} eventos
          </span>
          <div className="s2-pagination-controls">
            <button
              type="button"
              disabled={paged.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={15} strokeWidth={1.85} aria-hidden="true" />
              Anterior
            </button>
            <span>
              Página {paged.page} / {paged.totalPages}
            </span>
            <button
              type="button"
              disabled={paged.page >= paged.totalPages}
              onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
            >
              Siguiente
              <ChevronRight size={15} strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}

      <div className="collection-note">
        <AudioLines size={17} strokeWidth={1.85} aria-hidden="true" />
        <span>Grandes experiencias. Todos los detalles bajo control.</span>
        <span>AFORO STUDIO</span>
      </div>
    </div>
  );
}

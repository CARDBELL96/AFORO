import { StudioIcon } from "../components/StudioIcon";
import { Layers, ReceiptText, ListFilter, ArrowDownUp, ChartColumn, CircleOff, ShoppingBag } from "lucide-react";
import SalesIntelligence from "./SalesIntelligence";
import { useId, useMemo, useState } from "react";
import {
  BadgeHelp,
  ArrowDownToLine,
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Search,
  Ticket,
  TrendingUp,
} from "lucide-react";
import { money, number } from "../data";
import { csvDownload, inventoryFor, ledgerFor } from "../ledger";
import { EventImage } from "../media";
import type { EventData } from "../models";
import {
  daysInMonth,
  emptySales,
  groupRevenue,
  payments,
  paymentPercentages,
  previousMonth,
  salesCsv,
  salesAIContext,
  sectorKey,
  selectOrders,
  timeline,
  totals,
} from "../sales";
import type { SalesFilters } from "../sales";
const colors = ["var(--coral-text)", "var(--analytics)", "var(--operations)"];
const exactMoney = (value: number) =>
  "S/ " +
  new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value / 100);
const monthLabel = (label: string) =>
  new Date(label + "-15T12:00:00").toLocaleDateString("es-PE", {
    month: "short",
    year: "numeric",
  });

function Trend({
  data: series,
  grouping,
  month,
  previous,
  comparison,
}: {
  data: ReturnType<typeof timeline>;
  grouping:string;
  month: string;
  previous: string;
  comparison: boolean;
}) {
  const fill = useId();
  const [active, setActive] = useState<number>();
  const [showCompare, setShowCompare] = useState(true);
  const actualLast = month ? daysInMonth(month) - 1 : series.length - 1;
  const compareLast = comparison ? daysInMonth(previous) - 1 : 0;
  const compareEnabled = comparison && showCompare;
  const data = compareEnabled ? series : series.slice(0, actualLast + 1);
  if (!data.length || !data.some((p) => p.value || p.compare))
    return (
      <section className="sales-card">
        <h2>Evolución de ingresos</h2>
        <div className="sales-empty">No hay ingresos pagados para mostrar.</div>
      </section>
    );
  const formatLabel = (label:string) => month ? "Día " + label : grouping === "month" ? monthLabel(label)
    : (grouping === "week" ? "Sem. " : "") + new Date(label+"T12:00:00").toLocaleDateString("es-PE",{day:"numeric",month:"short",year:"2-digit"});
  if (data.length === 1) return <section className="sales-card single-period">
    <h2><StudioIcon icon={TrendingUp}/> Ingresos del periodo</h2>
    <strong key={data[0].value}>{exactMoney(data[0].value)}</strong>
    <p>{formatLabel(data[0].label)} · Único periodo con ventas</p>
  </section>;
  const peak = Math.max(
    100,
    ...data.map((point) =>
      Math.max(point.value, comparison && showCompare ? point.compare : 0),
    ),
  );
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const stride = Math.ceil(peak / 4 / unit) * unit;
  const max = stride * 4;
  const x = (i: number) =>
    66 +
    (i / Math.max(1, data.length - 1)) * 678 +
    (data.length === 1 ? 339 : 0);
  const y = (value: number) => 214 - (value / max) * 181;
  const line = (key: "value" | "compare") =>
    data
      .slice(0, (key === "value" ? actualLast : compareLast) + 1)
      .map(
        (point, index) => (index ? "L" : "M") + x(index) + " " + y(point[key]),
      )
      .join(" ");
  const focus = active === undefined ? null : data[active];
  return (
    <section className="sales-card sales-trend">
      <div className="sales-card-head">
        <div>
          <h2>Evolución de ingresos</h2>
          <p>
            {month ? "Acumulado diario del mes" : grouping === "week" ? "Semanas desde el lunes" : grouping === "day" ? "Ingresos diarios" : "Ingresos por mes"} ·
            PEN
          </p>
        </div>
        <TrendingUp size={20} />
      </div>
      <div className="sales-chart-wrap">
        <svg
          viewBox="0 0 770 249"
          role="group"
          aria-label="Evolución de ingresos de demostración"
        >
          <defs>
            <linearGradient
              id={fill}
              x1="0"
              x2="0"
              y1="0"
              y2="1"
              gradientUnits="objectBoundingBox"
            >
              <stop stopColor={colors[0]} stopOpacity=".3" />
              <stop offset="1" stopColor={colors[0]} stopOpacity=".015" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line
                x1="66"
                x2="744"
                y1={y(i * stride)}
                y2={y(i * stride)}
                stroke="#393944"
                strokeDasharray={i ? "4 5" : undefined}
              />
              <text x="59" y={y(i * stride) + 4} textAnchor="end">
                {money((i * stride) / 100)}
              </text>
            </g>
          ))}
          {data.length > 1 && (
            <path
              d={
                line("value") +
                " L " +
                x(actualLast) +
                " 214 L " +
                x(0) +
                " 214 Z"
              }
              fill={`url(#${fill})`}
            />
          )}
          {comparison && showCompare && (
            <path
              d={line("compare")}
              fill="none"
              stroke={colors[1]}
              strokeWidth="2.5"
              strokeDasharray="7 5"
            />
          )}
          <path
            d={line("value")}
            fill="none"
            stroke={colors[0]}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {focus && active !== undefined && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1="32"
              y2="214"
              stroke="#f4f0e889"
              strokeDasharray="4 4"
            />
          )}
          {data.map((point, i) => (
            <g key={point.label}>
              {(i === 0 ||
                i === data.length - 1 ||
                i % Math.ceil(data.length / 6) === 0) && (
                <text x={x(i)} y="238" textAnchor="middle">
                  {month ? point.label : formatLabel(point.label)}
                </text>
              )}
              {i <= actualLast && (
                <circle
                  cx={x(i)}
                  cy={y(point.value)}
                  r={active === i ? 6 : data.length > 12 ? 2 : 4}
                  fill={colors[0]}
                  stroke="#17181e"
                  strokeWidth="1.4"
                />
              )}
              <rect
                tabIndex={0}
                role="button"
                aria-label={
                  (formatLabel(point.label)) +
                  " · " +
                  (i <= actualLast
                    ? exactMoney(point.value)
                    : "Solo mes anterior")
                }
                x={x(i) - Math.min(24, 320 / Math.max(1, data.length))}
                y="27"
                width={Math.min(48, 640 / Math.max(1, data.length))}
                height="193"
                fill="transparent"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(undefined)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(undefined)}
                onClick={() => setActive(i)}
              >
                <title>
                  {i <= actualLast
                    ? exactMoney(point.value)
                    : "Mes anterior · " + exactMoney(point.compare)}
                </title>
              </rect>
            </g>
          ))}
        </svg>
        {focus && (
          <div className="sales-tooltip" role="status">
            <b>{formatLabel(focus.label)}</b>
            {active! <= actualLast && <span>{exactMoney(focus.value)}</span>}
            {compareEnabled && active! <= compareLast && (
              <span>Mes anterior · {exactMoney(focus.compare)}</span>
            )}
          </div>
        )}
      </div>
      <div className="sales-legend">
        <span>
          <i style={{ background: colors[0] }} />
          {month ? monthLabel(month) : "Ingresos pagados"}
        </span>
        {comparison && (
          <button
            aria-pressed={showCompare}
            onClick={() => setShowCompare(!showCompare)}
          >
            <i
              style={{ background: colors[1], opacity: showCompare ? 1 : 0.3 }}
            />
            {monthLabel(previous)} · {showCompare ? "visible" : "oculto"}
          </button>
        )}
      </div>
    </section>
  );
}
function PaymentDonut({
  orders,
  data,
  selected,
  onSelect,
}: {
  data: ReturnType<typeof payments>;
  orders: ReturnType<typeof selectOrders>;
  selected: string;
  onSelect: (method: string) => void;
}) {
  const total = data.reduce((sum, row) => sum + row.cents, 0);
  const percentages = paymentPercentages(data.map((item) => item.cents));
  let offset = 0;
  return (
    <section className="sales-card sales-payment">
      <div className="sales-card-head">
        <div>
          <h2>Métodos de pago</h2>
          <p>Distribución de importes DEMO</p>
        </div>
        <CreditCard size={20} />
      </div>
      <div className="sales-donut">
        <svg
          key={data.map(item=>item.cents).join("-")}
          viewBox="0 0 160 160"
          aria-label="Distribución por métodos de pago"
        >
          <circle
            cx="80"
            cy="80"
            r="60"
            fill="none"
            stroke="#353641"
            strokeWidth="16"
          />
          {data.map(({ method, cents }, i) => {
            const size = total ? (cents / total) * 100 : 0;
            const segment = (
              <circle
                key={method}
                cx="80"
                cy="80"
                r="60"
                pathLength="100"
                fill="none"
                stroke={colors[i]}
                strokeWidth="16"
                strokeDasharray={size + " " + (100 - size)}
                strokeDashoffset={-offset}
                transform="rotate(-90 80 80)"
                opacity={!selected || selected === method ? 1 : 0.28}
                onClick={() => onSelect(method)}
              >
                <title>{method + " · " + exactMoney(cents)}</title>
              </circle>
            );
            offset += size;
            return size ? segment : null;
          })}
        </svg>
        <div>
          <small>{selected || "Total pagado"}</small>
          <strong>
            {money(
              (selected
                ? (data.find((row) => row.method === selected)?.cents ?? 0)
                : total) / 100,
            )}
          </strong>
        </div>
      </div>
      <div className="payment-legend">
        {data.map(({ method, cents }, i) => (
          <button
            key={method}
            aria-pressed={selected === method}
            onClick={() => onSelect(method)}
            title={exactMoney(cents)}
          >
            <i style={{ background: colors[i] }} />
            <span>{method}<small>{exactMoney(cents)} · Órdenes {orders.filter(r=>r.method===method && r.state==="Pagado").length}</small></span>
            <strong>{percentages[i].toFixed(1)} %</strong>
          </button>
        ))}
      </div>
    </section>
  );
}
export default function SalesAnalytics({ events }: { events: EventData[] }) {
  const [grouping,setGrouping] = useState("month");
  const [expanded,setExpanded] = useState(false);
  const [ascending,setAscending] = useState(false);
  const [detail,setDetail] = useState("");
  const [filters, setFilters] = useState(emptySales);
  const [page, setPage] = useState(0);
  const sales = useMemo(() => ledgerFor(events), [events]);
  const rows = useMemo(() => selectOrders(sales, filters), [sales, filters]);
  const methodRows = selectOrders(sales,{...filters,method:""});
  const series = !filters.month && grouping !== "month"
    ? [...groupRevenue(rows, row => {
      if (grouping==="day") return row.date.slice(0,10);
      const date = new Date(row.date.slice(0,10)+"T12:00:00Z");
      date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
      return date.toISOString().slice(0,10);
    })].sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value,compare:0}))
    : null;
  const contextEvents = events.filter(
    (event) => !filters.event || event.id === filters.event,
  );
  const sectors = contextEvents.flatMap((event) =>
    inventoryFor(event).map((sector) => ({
      ...sector,
      event: event.name,
      key: sectorKey(event.id, sector.id!),
    })),
  );
  const scope = sectors.filter(
    (sector) => !filters.sector || sector.key === filters.sector,
  );
  const capacity = scope.reduce((sum, sector) => sum + sector.capacity, 0);
  const used = scope.reduce((sum, sector) => sum + sector.issued, 0);
  const metrics = totals(rows);
  const paidRows = rows.filter((row) => row.state === "Pagado");
  const reservedShare = metrics.paid + metrics.reserved
    ? (metrics.reserved / (metrics.paid + metrics.reserved)) * 100
    : 0;
  const averageOrder = paidRows.length ? metrics.cents / paidRows.length / 100 : 0;
  const assistantNotes = [
    metrics.cents > 0
      ? `El filtro reúne ${number(metrics.paid)} entradas pagadas en ${number(paidRows.length)} órdenes, con un ingreso de ${money(metrics.cents / 100)}.`
      : "Este filtro no contiene ingresos pagados; amplía el periodo o el estado para encontrar señales comerciales.",
    metrics.reserved > 0
      ? `${number(metrics.reserved)} entradas siguen reservadas (${reservedShare.toFixed(1)} % de pagadas más reservadas). Revisa su vencimiento antes de liberar inventario.`
      : "No hay reservas activas en el conjunto filtrado.",
    capacity
      ? `${number(used)} de ${number(capacity)} plazas están emitidas en el alcance (${Math.round((100 * used) / capacity)} % de ocupación comercial). Esta cifra no representa asistencia física.`
      : "No hay capacidad asociada al alcance seleccionado para estimar ocupación comercial.",
    paidRows.length
      ? `El importe promedio por orden pagada es ${money(averageOrder)}. Contrástalo con el precio y la mezcla de sectores antes de cambiar una promoción.`
      : "Aún no hay órdenes pagadas para calcular el importe promedio.",
  ];
  const months = [...new Set(sales.map((row) => row.date.slice(0, 7)))]
    .sort()
    .reverse();
  const previous = filters.month ? previousMonth(filters.month) : "";
  const previousRows = previous
    ? selectOrders(sales, { ...filters, month: previous })
    : [];
  const hasCompare =
    filters.month !== "" &&
    rows.some((row) => row.state === "Pagado") &&
    previousRows.some((row) => row.state === "Pagado");
  const previousTotal = totals(previousRows).cents;
  const delta =
    hasCompare && previousTotal > 0
      ? ((metrics.cents - previousTotal) / previousTotal) * 100
      : null;
  const byEvent = groupRevenue(rows, (row) => row.eventId);
  const qtyByEvent = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.state === "Pagado") {
        map.set(row.eventId, (map.get(row.eventId) ?? 0) + row.qty);
      }
    }
    return map;
  }, [rows]);
  const ranked = events
    .filter((event) => byEvent.has(event.id))
    .sort((a, b) => byEvent.get(b.id)! - byEvent.get(a.id)!);
  const maxEventRevenue = Math.max(1, ...ranked.map((e) => byEvent.get(e.id) ?? 0));
  const [activeKpi, setActiveKpi] = useState<string | null>(null);
  const bySector = groupRevenue(rows, (row) =>
    sectorKey(row.eventId, row.sectorId),
  );
  const sectorRank = sectors
    .filter((sector) => bySector.has(sector.key))
    .sort((a, b) => (ascending ? -1 : 1)*(bySector.get(b.key)! - bySector.get(a.key)!));
  const maxSector = Math.max(1, ...bySector.values());
  const set = (key: keyof SalesFilters, value: string) => {
    setExpanded(false);
    setDetail("");
    setFilters((old) => ({
      ...old,
      [key]: value,
      ...(key === "event" ? { sector: "" } : {}),
    }));
    setPage(0);
  };
  const choose = (method: string) =>
    set("method", filters.method === method ? "" : method);
  const cards = [
    [
      "Ingresos pagados",
      money(metrics.cents / 100),
      delta === null
        ? "Importe dentro del filtro"
        : (delta >= 0 ? "+" : "") + delta.toFixed(1) + " % vs. mes anterior",
      TrendingUp,
    ],
    [
      "Entradas pagadas",
      number(metrics.paid),
      "Transacciones dentro del filtro",
      Ticket,
    ],
    [
      "Órdenes pagadas", number(paidRows.length), "Compras confirmadas", ShoppingBag,
    ],
    [
      "Entradas reservadas",
      number(metrics.reserved),
      "Reservas dentro del filtro",
      CalendarDays,
    ],
    [
      "Ocupación comercial",
      capacity ? Math.round((100 * used) / capacity) + " %" : "0 %",
      number(used) +
        " emitidas de " +
        number(capacity) +
        " plazas en el alcance",
      ArrowUpRight,
    ],
  ] as const;
  const breakdown = !activeKpi ? [] : activeKpi === "Ocupación comercial"
    ? scope.map(sector=>({key:sector.key,label:sector.name+" · "+sector.event,value:number(sector.issued)+" / "+number(sector.capacity)}))
    : contextEvents.flatMap(event=>{
        const matching=rows.filter(row=>row.eventId===event.id && row.state===(activeKpi==="Entradas reservadas"?"Reservado":"Pagado"));
        if (!matching.length) return [];
        const value=activeKpi==="Ingresos pagados" ? exactMoney(totals(matching).cents)
          : activeKpi==="Órdenes pagadas" ? number(matching.length)+" órdenes"
          : number(matching.reduce((sum,row)=>sum+row.qty,0))+" entradas";
        return [{key:event.id,label:event.name,value}];
      });
  const pageSize = 12;
  return (
    <div className="sales-analytics">
      <div className="sales-filters">
        {events.length > 1 && (
          <label>
            <span><StudioIcon icon={Ticket} size="xs"/> Evento</span>
            <select
              value={filters.event}
              onChange={(e) => set("event", e.target.value)}
            >
              <option value="">Todos los eventos</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span><StudioIcon icon={CalendarDays} size="xs"/> Periodo</span>
          <select
            value={filters.month}
            onChange={(e) => set("month", e.target.value)}
          >
            <option value="">Todo el periodo</option>
            {months.map((month) => (
              <option key={month} value={month}>
                {monthLabel(month)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span><StudioIcon icon={Layers} size="xs"/> Sector</span>
          <select
            value={filters.sector}
            onChange={(e) => set("sector", e.target.value)}
          >
            <option value="">Todos los sectores</option>
            {sectors.map((sector) => (
              <option value={sector.key} key={sector.key}>
                {sector.name}
                {contextEvents.length > 1 ? " · " + sector.event : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span><StudioIcon icon={CreditCard} size="xs"/> Estado de pago</span>
          <select
            value={filters.state}
            onChange={(e) => set("state", e.target.value)}
          >
            <option value="">Todos</option>
            {["Pagado", "Reservado", "Anulado"].map((state) => (
              <option key={state}>{state}</option>
            ))}
          </select>
        </label>
        <button
          className="secondary"
          onClick={() => {
            setExpanded(false); setDetail("");
            setFilters(emptySales);
            setPage(0);
          }}
        >
          <StudioIcon icon={ListFilter} size="sm"/> Limpiar filtros
        </button>
      </div>
      <div className="sales-kpis s2-interactive-kpis" role="region" aria-label="Indicadores comerciales">
        {cards.map(([label, value, sub, Icon]) => {
          const isSelected = activeKpi === label;
          return (
            <button
              type="button"
              key={label}
              className="s2-kpi-btn"
              aria-pressed={isSelected}
              onClick={() => setActiveKpi((prev) => (prev === label ? null : label))}
            >
              <div className="s2-kpi-head">
                <span>{label}</span>
                <Icon size={16} strokeWidth={1.85} aria-hidden="true" />
              </div>
              <strong key={value} className="s2-kpi-val">{value}</strong>
              <small className="s2-kpi-sub">{sub}</small><span className="metric-link">{isSelected ? "Ocultar" : "Ver detalle"} <StudioIcon icon={ArrowUpRight} size="xs"/></span>
            </button>
          );
        })}
      </div>
      {activeKpi && (
        <section className="s2-kpi-drawer" aria-label={`Detalle de ${activeKpi}`}>
          <div className="s2-kpi-drawer-head">
            <div>
              <strong>{activeKpi}</strong>
              <p className="muted" style={{ margin: "2px 0 0", fontSize: 12.5 }}>
                {activeKpi==="Ocupación comercial" ? "Inventario actual de los sectores seleccionados" : activeKpi==="Entradas reservadas" ? rows.filter(r=>r.state==="Reservado").length+" reservas en el filtro" : number(paidRows.length)+" órdenes pagadas · "+exactMoney(metrics.cents)}
              </p>
            </div>
            <button
              type="button"
              className="secondary"
              onClick={() => setActiveKpi(null)}
            >
              Cerrar detalle
            </button>
          </div>
          <div className="s2-kpi-drawer-grid">
            {breakdown.map(item=><div key={item.key} className="s2-kpi-drawer-item">
              <span>{item.label}</span><strong>{item.value}</strong>
            </div>)}
            {!breakdown.length && <p>Sin actividad en el filtro seleccionado.</p>}
          </div>
        </section>
      )}
      {!filters.month && <label className="period-picker"><StudioIcon icon={ChartColumn}/> Agrupar ingresos
        <select value={grouping} onChange={e=>setGrouping(e.target.value)}><option value="month">Por mes</option><option value="week">Por semana</option><option value="day">Por día</option></select>
      </label>}
      <div className="sales-chart-grid">
        <Trend
          key={filters.month+grouping}
          grouping={grouping}
          data={series ?? timeline(rows, filters.month, hasCompare ? previousRows : [])}
          month={filters.month}
          previous={previous}
          comparison={hasCompare}
        />
        <PaymentDonut
          orders={methodRows} data={payments(methodRows)}
          selected={filters.method}
          onSelect={choose}
        />
      </div>
      <div className="sales-rank-grid">
        <section className="sales-card">
          <div className="sales-card-head">
            <div>
              <h2>Ranking de eventos</h2>
              <p>Ordenado por ingresos pagados</p>
            </div>
          </div>
          {ranked.length ? (
            <div className="s2-rank-list">
              {ranked.map((event, index) => {
                const revCents = byEvent.get(event.id) ?? 0;
                const soldCount = qtyByEvent.get(event.id) ?? 0;
                const share = 100 * revCents / maxEventRevenue;
                return (
                  <button
                    type="button"
                    className="sales-rank s2-rank-row"
                    key={event.id}
                    aria-pressed={filters.event === event.id}
                    onClick={() =>
                      set("event", filters.event === event.id ? "" : event.id)
                    }
                  >
                    <span className="s2-rank-pos">#{index + 1}</span>
                    <div className="s2-rank-thumb" aria-hidden="true">
                      <EventImage event={event} kind="thumbnail" eager={index < 3} />
                    </div>
                    <div className="s2-rank-body">
                      <span className="s2-rank-title" title={event.name}>
                        {event.name}
                      </span>
                      <div className="s2-rank-sub">
                        <span>{number(soldCount)} entradas vendidas</span>

                      </div>
                      <div className="s2-rank-bar" aria-hidden="true">
                        <i style={{ transform:"scaleX("+share/100+")" }} />
                      </div>
                    </div>
                    <div className="s2-rank-metrics">
                      <strong>{money(revCents / 100)}</strong>

                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="sales-empty">
              Sin eventos con ingresos para el filtro seleccionado.
            </div>
          )}
        </section>
        <section className="sales-card">
          <div className="sales-card-head">
            <div>
              <h2>Rendimiento por sectores</h2>
              <button className="text-button" onClick={()=>setAscending(!ascending)}><StudioIcon icon={ArrowDownUp} size="xs"/> {ascending?"Menor ingreso primero":"Mayor ingreso primero"}</button>
            </div>
          </div>
          {sectorRank.length ? (
            <div className="sales-sector-list">
              {sectorRank.slice(0,expanded ? undefined : 5).map((sector) => (
                <button
                  className="sales-sector"
                  title={exactMoney(bySector.get(sector.key)!)}
                  aria-pressed={filters.sector === sector.key}
                  key={sector.key}
                  onClick={() =>
                    set(
                      "sector",
                      filters.sector === sector.key ? "" : sector.key,
                    )
                  }
                >
                  <span>
                    <b>{sector.name}</b> · {sector.event}
                  </span>
                  <strong>{money(bySector.get(sector.key)! / 100)}</strong>
                  <div>
                    <i
                      style={{
                        transform:"scaleX("+bySector.get(sector.key)! / maxSector+")",
                        background: sector.color,
                      }}
                    />
                  </div>
                </button>
              ))}
              {sectorRank.length>5 && <button className="secondary" onClick={()=>setExpanded(!expanded)}>{expanded?"Ver menos":"Ver todos ("+sectorRank.length+")"}</button>}
            </div>
          ) : (
            <p>Sin sectores con ingresos para el filtro.</p>
          )}
        </section>
      </div>
      <section className="sales-card sales-ai-panel" aria-labelledby="sales-ai-title">
        <div className="sales-card-head">
          <div>
            <span className="sales-ai-eyebrow"><BadgeHelp size={15} /> COPILOTO DE VENTAS · DEMO</span>
            <h2 id="sales-ai-title">Lectura del rendimiento</h2>
            <p>Observaciones calculadas localmente con los filtros actuales.</p>
          </div>
          <span className="sales-ai-local">Sin conexión externa</span>
        </div>
        <ul className="sales-ai-notes">
          {assistantNotes.map((note) => <li key={note}>{note}</li>)}
        </ul>
        <small className="sales-ai-disclaimer">Asistente heurístico de demostración; no usa un modelo generativo ni datos reales. Confirma las cifras antes de tomar decisiones.</small>
      </section>
      <SalesIntelligence
        key={JSON.stringify(filters)}
        context={salesAIContext(rows, scope, filters.month)}
        sectorLabels={scope.slice(0, 24).map((sector) => sector.name + " · " + sector.event)}
      />
      <section className="sales-card sales-transactions">
        <div className="sales-card-head">
          <div>
            <h2><StudioIcon icon={ReceiptText}/> Transacciones DEMO</h2>
            <p>
              {number(rows.length)} órdenes en el resultado
              {filters.method ? " · " + filters.method : ""}
            </p>
          </div>
          <div className="sales-search">
            <label>
              <Search size={16} />
              <input
                type="search"
                aria-label="Buscar transacciones"
                placeholder="Buscar orden o comprador"
                value={filters.query}
                onChange={(e) => set("query", e.target.value)}
              />
            </label>
            <button
              className="secondary"
              onClick={() =>
                csvDownload("aforo-transacciones-demo.csv", salesCsv(rows))
              }
            >
              <ArrowDownToLine size={16} /> Exportar CSV
            </button>
          </div>
        </div>
        {rows.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {[
                    "Orden",
                    "Fecha",
                    "Evento",
                    "Sector",
                    "Entradas",
                    "Importe",
                    "Método DEMO",
                    "Estado",
                  ].map((label) => (
                    <th scope="col" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice(page * pageSize, (page + 1) * pageSize)
                  .map((row) => (
                    <tr key={row.id}>
                      <td><button className="text-button" aria-expanded={detail===row.id} onClick={()=>setDetail(detail===row.id?"":row.id)}>{row.id.slice(0,8)} <StudioIcon icon={ArrowUpRight} size="xs"/></button>
                        {detail===row.id && <div className="order-reference"><b>Referencia DEMO</b><code>{row.id}</code></div>}</td>
                      <td>{new Date(row.date.slice(0,10)+"T12:00:00").toLocaleDateString("es-PE",{dateStyle:"medium"})}</td>
                      <td>{row.event}</td>
                      <td>{row.sector}</td>
                      <td>{row.qty}</td>
                      <td>{exactMoney(Math.round(row.amount * 100))}</td>
                      <td>{row.method}</td>
                      <td>
                        <span className="ops-pill" data-state={row.state}>
                          {row.state}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="sales-empty">
            <StudioIcon icon={CircleOff}/> No se encontraron transacciones con estos filtros.
          </div>
        )}
        {rows.length > 0 && (
          <div className="ops-pagination">
            <button
              className="secondary"
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </button>
            <span>
              {page * pageSize + 1}–
              {Math.min(rows.length, (page + 1) * pageSize)} de{" "}
              {number(rows.length)}
            </span>
            <button
              className="secondary"
              disabled={(page + 1) * pageSize >= rows.length}
              onClick={() => setPage(page + 1)}
            >
              Siguiente
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

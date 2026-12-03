import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  DoorOpen,
  ScanLine,
  Search,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { money, number, organizer } from "../data";
import { readLocal, writeLocal } from "../demo";
import {
  ledgerFor,
  inventoryFor,
  accessFor,
  purchaseLimit,
  type Order,
} from "../ledger";
import type { EventData } from "../models";

const ticketStates = [
  "Disponible",
  "Reservada",
  "Emitida",
  "Utilizada",
  "Anulada",
];
const phases = ["Antes", "Durante", "Después"];
function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: React.ReactNode[][];
}) {
  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, index) => (
            <tr key={index}>
              {cells.map((cell, i) => (
                <td key={i}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="ops-empty">
      <Search size={21} />
      <p>No hay registros para los filtros aplicados.</p>
    </div>
  );
}
function Metrics({ items }: { items: [string, string][] }) {
  return (
    <div className="ops-metrics">
      {items.map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
function TicketDetail({
  order,
  index,
  status,
  onClose,
}: {
  order: Order;
  index: number;
  status: string;
  onClose: () => void;
}) {
  return (
    <section
      className="beta-panel record-panel"
      aria-label="Detalle de entrada"
    >
      <div className="ops-heading">
        <h2>
          <Ticket size={17} /> Entrada {order.id}-{index + 1}
        </h2>
        <button
          className="icon-button"
          aria-label="Cerrar detalle"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      <p>
        {order.event} · {order.sector}
      </p>
      <p>
        {order.buyer} · Orden {order.id}
      </p>
      <p>
        {status} · {order.method} · {order.date}
      </p>
    </section>
  );
}

export function Insights({
  section,
  events,
}: {
  section: "Entradas" | "Audiencia" | "Accesos";
  events: EventData[];
}) {
  const [eventId, setEventId] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [phase, setPhase] = useState("Antes");
  const [view, setView] = useState("Inventario");
  const [page, setPage] = useState(0);
  const [ticketDetail, setTicketDetail] = useState<{
    order: Order;
    index: number;
    status: string;
  }>();
  const [buyer, setBuyer] = useState("");
  const selected = eventId
    ? events.filter((event) => event.id === eventId)
    : events;
  const all = useMemo(() => ledgerFor(events), [events]);
  const selectedRows = all.filter((row) => !eventId || row.eventId === eventId);
  const matches = (value: string) =>
    value.toLowerCase().includes(query.trim().toLowerCase());
  const rows = selectedRows
    .filter((row) =>
      matches([row.event, row.buyer, row.id, row.sector].join(" ")),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const paid = rows.filter((row) => row.state === "Pagado");
  const inventory = selected.flatMap((event) =>
    inventoryFor(event).map((sector) => ({ ...sector, event: event.name })),
  );
  const capacity = inventory.reduce((sum, row) => sum + row.capacity, 0);
  const reserved = inventory.reduce((sum, row) => sum + row.held, 0);
  const commercial = inventory.reduce((sum, row) => sum + row.issued, 0);
  const usage = Object.fromEntries(
    events.map((event) => [event.id, accessFor(event, phase).accepted]),
  );
  const tickets = selectedRows
    .flatMap((order) =>
      Array.from({ length: order.qty }, (_, index) => {
        let status =
          ticketStates[
            order.state === "Reservado" ? 1 : order.state === "Anulado" ? 4 : 2
          ];
        if (order.state === "Pagado" && usage[order.eventId] > 0) {
          status = "Utilizada";
          usage[order.eventId]--;
        }
        return { order, index, status };
      }),
    )
    .filter(
      (item) =>
        (!filter || item.status === filter) &&
        matches(
          item.order.id +
            "-" +
            (item.index + 1) +
            " " +
            item.order.buyer +
            " " +
            item.order.event,
        ),
    );
  const buyers = [
    ...rows.reduce((map, row) => {
      const list = map.get(row.buyer) ?? [];
      list.push(row);
      map.set(row.buyer, list);
      return map;
    }, new Map<string, Order[]>()),
  ].filter(([, orders]) => {
    const count = orders.filter((order) => order.state === "Pagado").length;
    return filter === "Recurrentes"
      ? count > 1
      : filter === "Primera compra"
        ? count === 1
        : count > 0;
  });
  const displayed = section === "Audiencia" ? buyers.length : tickets.length;
  const pageSize = 12;
  const pageRows = (
    <div className="ops-pagination">
      <button
        className="secondary"
        disabled={!page}
        onClick={() => setPage(page - 1)}
      >
        Anterior
      </button>
      <span>
        {displayed ? page * pageSize + 1 : 0}–
        {Math.min(displayed, (page + 1) * pageSize)} de {number(displayed)}
      </span>
      <button
        className="secondary"
        disabled={(page + 1) * pageSize >= displayed}
        onClick={() => setPage(page + 1)}
      >
        Siguiente
      </button>
    </div>
  );
  const accepted = selected.reduce(
    (sum, event) => sum + accessFor(event, phase).accepted,
    0,
  );
  const rejected = selected.reduce(
    (sum, event) => sum + accessFor(event, phase).rejected,
    0,
  );
  const change = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(0);
    setTicketDetail(undefined);
    setBuyer("");
  };
  return (
    <div className="insights">
      <div className="ops-toolbar">
        {events.length > 1 && (
          <label>
            Evento
            <select
              value={eventId}
              onChange={(e) => change(setEventId, e.target.value)}
            >
              <option value="">Todos los eventos</option>
              {events.map((event) => (
                <option value={event.id} key={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {section !== "Accesos" && (
          <label className="ops-search">
            Buscar
            <input
              type="search"
              value={query}
              placeholder={
                section === "Entradas"
                  ? "Código, comprador o evento"
                  : "Orden, comprador, sector o evento"
              }
              onChange={(e) => change(setQuery, e.target.value)}
            />
          </label>
        )}
        {section === "Accesos" && (
          <label>
            Escenario DEMO
            <select
              value={phase}
              onChange={(e) => change(setPhase, e.target.value)}
            >
              {phases.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        )}
        {section === "Entradas" && view === "Boletos" && (
          <>
            <label>
              Estado
              <select
                value={filter}
                onChange={(e) => change(setFilter, e.target.value)}
              >
                <option value="">Todos</option>
                {ticketStates.slice(1).map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              Escenario DEMO
              <select
                value={phase}
                onChange={(e) => change(setPhase, e.target.value)}
              >
                {phases.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      {section === "Entradas" && (
        <>
          <Metrics
            items={[
              ["Disponibles", number(capacity - commercial - reserved)],
              ["Reservadas", number(reserved)],
              ["Emitidas", number(commercial)],
              ["Aforo total", number(capacity)],
            ]}
          />
          <div className="ops-switch">
            {["Inventario", "Boletos"].map((value) => (
              <button
                className="secondary"
                aria-pressed={view === value}
                key={value}
                onClick={() => change(setView, value)}
              >
                {value}
              </button>
            ))}
          </div>
          {ticketDetail && (
            <TicketDetail
              {...ticketDetail}
              onClose={() => setTicketDetail(undefined)}
            />
          )}
          <section className="beta-panel">
            <h2>
              {view === "Inventario"
                ? "Inventario por sectores"
                : "Boletos individuales"}
            </h2>
            {view === "Inventario" ? (
              <DataTable
                headers={[
                  "Evento",
                  "Sector",
                  "Precio",
                  "Aforo",
                  "Emitidas",
                  "Reservadas",
                  "Disponibles",
                ]}
                rows={inventory
                  .filter((row) => matches(row.event + " " + row.name))
                  .map((row) => [
                    row.event,
                    <span>
                      <i
                        className="sector-swatch"
                        style={{ background: row.color }}
                      />
                      {row.name}
                    </span>,
                    money(row.price),
                    row.capacity,
                    row.issued,
                    row.held,
                    row.available,
                  ])}
              />
            ) : (
              <>
                <DataTable
                  headers={["Código", "Evento", "Sector", "Estado", "Detalle"]}
                  rows={tickets
                    .slice(page * pageSize, (page + 1) * pageSize)
                    .map((ticket) => [
                      ticket.order.id + "-" + (ticket.index + 1),
                      ticket.order.event,
                      ticket.order.sector,
                      <span className="ops-pill" data-state={ticket.status}>
                        {ticket.status}
                      </span>,
                      <button
                        className="icon-button"
                        aria-label={
                          "Ver entrada " +
                          ticket.order.id +
                          "-" +
                          (ticket.index + 1)
                        }
                        onClick={() => setTicketDetail(ticket)}
                      >
                        <ArrowRight size={16} />
                      </button>,
                    ])}
                />
                {pageRows}
              </>
            )}
          </section>
        </>
      )}
      {section === "Audiencia" && (
        <>
          <Metrics
            items={[
              ["Compradores de muestra", number(buyers.length)],
              ["Órdenes pagadas", number(paid.length)],
              ["Máximo de entradas por orden", String(purchaseLimit)],
            ]}
          />
          <div className="ops-switch">
            {["Todos", "Recurrentes", "Primera compra"].map((value) => (
              <button
                className="secondary"
                aria-pressed={
                  filter === value || (!filter && value === "Todos")
                }
                key={value}
                onClick={() => change(setFilter, value)}
              >
                {value}
              </button>
            ))}
          </div>
          {buyer && (
            <section className="beta-panel record-panel">
              <div className="ops-heading">
                <h2>{buyer}</h2>
                <button
                  className="icon-button"
                  aria-label="Cerrar perfil"
                  onClick={() => setBuyer("")}
                >
                  <X size={18} />
                </button>
              </div>
              <DataTable
                headers={[
                  "Orden",
                  "Fecha",
                  "Evento",
                  "Entradas",
                  "Importe",
                  "Estado",
                ]}
                rows={all
                  .filter((order) => order.buyer === buyer)
                  .map((order) => [
                    order.id,
                    order.date,
                    order.event,
                    order.qty,
                    money(order.amount),
                    order.state,
                  ])}
              />
            </section>
          )}
          <section className="beta-panel">
            <h2>
              <Users size={18} /> Perfiles ficticios
            </h2>
            <DataTable
              headers={[
                "Comprador",
                "Segmento",
                "Compras pagadas",
                "Entradas",
                "Historial",
              ]}
              rows={buyers
                .slice(page * pageSize, (page + 1) * pageSize)
                .map(([name, orders]) => {
                  const history = orders!.filter(
                    (row) => row.state === "Pagado",
                  );
                  return [
                    name,
                    history.length > 1 ? "Recurrente" : "Primera compra",
                    history.length,
                    history.reduce((sum, row) => sum + row.qty, 0),
                    <button
                      className="secondary"
                      onClick={() => setBuyer(name)}
                    >
                      Ver perfil
                    </button>,
                  ];
                })}
            />
            {pageRows}
          </section>
        </>
      )}
      {section === "Accesos" && (
        <>
          <Metrics
            items={[
              ["Asistencia física", number(accepted)],
              ["Validaciones aceptadas", number(accepted)],
              ["Validaciones rechazadas", number(rejected)],
              ["Entradas emitidas", number(commercial)],
            ]}
          />
          <div className="analytics-grid">
            <section className="beta-panel">
              <h2>
                <DoorOpen size={18} /> Puertas y operadores
              </h2>
              <DataTable
                headers={["Puerta", "Operador DEMO", "Aceptadas", "Rechazadas"]}
                rows={["Norte", "Sur", "Preferente"].map((name, i) => [
                  name,
                  "Operador " + (i + 1),
                  Math.floor((accepted * (i + 1)) / 3) -
                    Math.floor((accepted * i) / 3),
                  Math.floor((rejected * (i + 1)) / 3) -
                    Math.floor((rejected * i) / 3),
                ])}
              />
            </section>
            <section className="beta-panel">
              <h2>
                <ScanLine size={18} /> Actividad del escenario
              </h2>
              {phase === "Antes" ? (
                <p>
                  El evento aún no inicia. Las puertas y los operadores están
                  listos para la simulación.
                </p>
              ) : (
                <ul className="activity-feed">
                  {Array.from({ length: Math.min(6, accepted) }, (_, i) => (
                    <li key={i}>
                      <CheckCircle2 size={16} />
                      <div>
                        <strong>
                          {i === 2 && rejected
                            ? "Rechazada · entrada ya utilizada"
                            : "Validación aceptada"}
                        </strong>
                        <small>
                          Puerta {["Norte", "Sur", "Preferente"][i % 3]} ·
                          operador {(i % 3) + 1}
                        </small>
                      </div>
                      <time>
                        {phase === "Durante" ? "19" : "22"}:
                        {String(54 - i * 2).padStart(2, "0")}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          <section className="beta-panel">
            <h2>Asistencia por evento</h2>
            <DataTable
              headers={["Evento", "Emitidas", "Asistentes", "% sobre emitidas"]}
              rows={selected.map((event) => {
                const count = accessFor(event, phase).accepted;
                return [
                  event.name,
                  event.sold,
                  count,
                  (event.sold ? Math.round((count / event.sold) * 100) : 0) +
                    " %",
                ];
              })}
            />
          </section>
        </>
      )}
    </div>
  );
}

type Member = { name: string; role: string; event: string; status: string };
const defaultMembers: Member[] = [
  {
    name: organizer.name,
    role: "Propietaria",
    event: "Todos",
    status: "Activo",
  },
  {
    name: "Mateo Rojas",
    role: "Operaciones",
    event: "Todos",
    status: "Activo",
  },
];
const roles: Record<string, string> = {
  Propietaria: "Administración completa",
  Operaciones: "Eventos, inventario y accesos",
  Analista: "Ventas y audiencia",
  Consulta: "Lectura del espacio",
};
export function Administration({
  section,
  events,
  onOrganization,
}: {
  section: "Equipo" | "Configuración";
  events: EventData[];
  onOrganization: (name: string) => void;
}) {
  const [members, setMembers] = useState(() =>
    readLocal("aforo-beta2-members", defaultMembers).map((member) =>
      member.role === "Propietaria"
        ? { ...member, name: organizer.name }
        : member,
    ),
  );
  const [invite, setInvite] = useState("");
  const [role, setRole] = useState("Operaciones");
  const [tab, setTab] = useState("Organización");
  const [settings, setSettings] = useState(() =>
    readLocal("aforo-organization", {
      name: "Prisma Producciones",
      city: "Lima",
      brand: "",
      digest: false,
    }),
  );
  const [feedback, setFeedback] = useState("");
  const saveMembers = (next: Member[]) => {
    try {
      writeLocal("aforo-beta2-members", next);
      setMembers(next);
      setFeedback("Equipo actualizado.");
    } catch {
      setFeedback("No se pudieron guardar los cambios.");
    }
  };
  const update = (index: number, changes: Partial<Member>) =>
    saveMembers(
      members.map((member, i) =>
        i === index ? { ...member, ...changes } : member,
      ),
    );
  return (
    <>
      {section === "Equipo" ? (
        <>
          <section className="beta-panel">
            <h2>Miembros y permisos</h2>
            <DataTable
              headers={[
                "Miembro",
                "Rol",
                "Permisos",
                "Evento asignado",
                "Estado",
              ]}
              rows={members.map((member, i) => [
                <span className="member-label">
                  <span className="avatar">
                    {member.name
                      .split(" ")
                      .slice(0, 2)
                      .map((word) => word[0])
                      .join("")}
                  </span>
                  {member.name}
                </span>,
                i === 0 ? (
                  member.role
                ) : (
                  <select
                    aria-label={"Rol de " + member.name}
                    value={member.role}
                    onChange={(e) => update(i, { role: e.target.value })}
                  >
                    {Object.keys(roles)
                      .slice(1)
                      .map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                  </select>
                ),
                roles[member.role],
                i === 0 ? (
                  "Todos"
                ) : (
                  <select
                    aria-label={"Evento de " + member.name}
                    value={member.event}
                    onChange={(e) => update(i, { event: e.target.value })}
                  >
                    <option>Todos</option>
                    {events.map((event) => (
                      <option value={event.id} key={event.id}>
                        {event.name}
                      </option>
                    ))}
                  </select>
                ),
                member.status,
              ])}
            />
          </section>
          <section className="beta-panel">
            <h2>Invitación simulada</h2>
            <form
              className="beta-fields beta-two"
              onSubmit={(e) => {
                e.preventDefault();
                const name = invite.trim();
                if (
                  !name ||
                  members.some(
                    (member) =>
                      member.name.toLowerCase() === name.toLowerCase(),
                  )
                ) {
                  setFeedback(
                    "Escribe un nombre ficticio que aún no figure en el equipo.",
                  );
                  return;
                }
                saveMembers([
                  ...members,
                  { name, role, event: "Todos", status: "Invitación DEMO" },
                ]);
                setInvite("");
              }}
            >
              <label>
                Nombre ficticio
                <input
                  required
                  value={invite}
                  onChange={(e) => setInvite(e.target.value)}
                  maxLength={60}
                />
              </label>
              <label>
                Rol
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  {Object.keys(roles)
                    .slice(1)
                    .map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                </select>
              </label>
              <button className="primary">Crear invitación DEMO</button>
            </form>
          </section>
        </>
      ) : (
        <>
          <div className="ops-switch">
            {[
              "Organización",
              "Identidad visual",
              "Preferencias",
              "Seguridad",
              "Integraciones",
            ].map((value) => (
              <button
                className="secondary"
                key={value}
                aria-pressed={tab === value}
                onClick={() => {
                  setFeedback("");
                  setTab(value);
                }}
              >
                {value}
              </button>
            ))}
          </div>
          <section className="beta-panel">
            <h2>{tab}</h2>
            {tab === "Seguridad" ? (
              <p>
                Organización DEMO con roles simulados. Identidad, sesiones y
                auditoría quedan pendientes para la integración.
              </p>
            ) : tab === "Integraciones" ? (
              <DataTable
                headers={["Servicio", "Estado"]}
                rows={["API Core", "Identity", "Resend", "Culqi"].map(
                  (service) => [service, "Pendiente"],
                )}
              />
            ) : (
              <form
                className="beta-fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!settings.name.trim()) {
                    setFeedback("Ingresa el nombre de la organización.");
                    return;
                  }
                  try {
                    writeLocal("aforo-organization", settings);
                    onOrganization(settings.name);
                    setFeedback("Preferencias guardadas en este navegador.");
                  } catch {
                    setFeedback("No se pudieron guardar los cambios.");
                  }
                }}
              >
                {tab === "Organización" ? (
                  <>
                    <label>
                      Nombre comercial
                      <input
                        required
                        maxLength={60}
                        value={settings.name}
                        onChange={(e) =>
                          setSettings({ ...settings, name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Ciudad
                      <input
                        required
                        value={settings.city}
                        onChange={(e) =>
                          setSettings({ ...settings, city: e.target.value })
                        }
                      />
                    </label>
                  </>
                ) : tab === "Identidad visual" ? (
                  <label>
                    Nombre público de marca
                    <input
                      value={settings.brand ?? ""}
                      onChange={(e) =>
                        setSettings({ ...settings, brand: e.target.value })
                      }
                    />
                  </label>
                ) : (
                  <>
                    <p>PEN (S/) · America/Lima</p>
                    <label className="check-label">
                      <input
                        type="checkbox"
                        checked={settings.digest ?? false}
                        onChange={(e) =>
                          setSettings({ ...settings, digest: e.target.checked })
                        }
                      />{" "}
                      Guardar preferencia de resumen semanal
                    </label>
                  </>
                )}
                <button className="primary">Guardar cambios</button>
              </form>
            )}
          </section>
        </>
      )}
      {feedback && (
        <p className="beta-feedback" role="status">
          {feedback}
        </p>
      )}
    </>
  );
}

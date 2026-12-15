import VenueIntelligence from "./VenueIntelligence";
import { useId, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import {
  BoxSelect,
  CircleHelp,
  Copy,
  Hand,
  Maximize,
  Minus,
  MousePointer2,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Shapes,
  Square,
  Trash2,
  Undo2,
} from "lucide-react";
import { money, number } from "../data";
import { sectorsFor } from "../demo";
import { inventoryFor } from "../ledger";
import type { EventData } from "../models";
import {
  addElement,
  changeElement,
  createElement,
  design,
  geometryIssue,
  height,
  kinds,
  loadVenue,
  overlaps,
  pathFor,
  redo,
  remember,
  removeElement,
  resizeElement,
  rotateElement,
  snapshot,
  templates,
  undo,
  validateVenue,
  width,
} from "../venue";
import type {
  Commitment,
  Element,
  History,
  Kind,
  Point,
  Shape,
  Venue,
} from "../venue";

const templateNames = {
  Arena: "Arena / estadio",
  Auditorio: "Auditorio / teatro",
  Festival: "Festival al aire libre",
  Club: "Club / local cerrado",
};
type Tool = "select" | "pan" | Shape;
type Drag = {
  type: "move" | "resize" | "rotate" | "pan";
  id?: string;
  point: Point;
  initial: Venue;
  item?: Element;
  camera: Point;
};
const formatShape = {
  rect: "Rectángulo",
  polygon: "Polígono",
  curve: "Sector curvo",
};
const pointOf = (e: PointerEvent, svg: SVGSVGElement): Point => {
  const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM()!.inverse(),
  );
  return [point.x, point.y];
};

export default function VenueDesigner({
  event,
  locks = {},
  locationContext,
  onChange,
  onPersist,
  onSelection,
  editable = false,
}: {
  event: EventData;
  locks?: Commitment;
  locationContext?: string;
  onChange?: (venue: Venue) => void;
  onPersist?: (venue: Venue) => void;
  onSelection?: (index: number) => void;
  editable?: boolean;
}) {
  const grid = useId();
  const model = useMemo(() => loadVenue(event, sectorsFor(event)), [event]);
  const [history, setHistory] = useState<History<Venue>>(() => snapshot(model));
  const [working, setWorking] = useState<Venue>();
  const [selected, setSelected] = useState(model.sectors[0]?.id ?? "stage");
  const [tool, setTool] = useState<Tool>("select");
  const [kind, setKind] = useState<Kind>("sector");
  const [vertices, setVertices] = useState<Point[]>([]);
  const [pan, setPan] = useState<Point>([0, 0]);
  const [zoom, setZoom] = useState(1);
  const [mode, setMode] = useState(editable ? "edit" : "buyer");
  const [message, setMessage] = useState("");
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  const edit = editable && mode === "edit";
  const venue = editable ? (working ?? history.present) : model;
  const item = venue.plan.elements.find((element) => element.id === selected);
  const sector = venue.sectors.find((entry) => entry.id === selected);
  const used = locks[selected] ?? { issued: 0, held: 0 };
  const clashes = useMemo(
    () => (edit ? overlaps(venue.plan) : []),
    [venue.plan, edit],
  );
  const issue = edit ? validateVenue(venue, locks) : "";
  const capacity = venue.sectors.reduce(
    (sum, entry) => sum + entry.capacity,
    0,
  );
  const potential = venue.sectors.reduce(
    (sum, entry) => sum + entry.capacity * entry.price,
    0,
  );
  const consistentEvent = {
    ...event,
    sectors: venue.sectors,
    capacity,
    sectorCommitments: Object.values(locks).some(
      (entry) => entry.issued + entry.held > 0,
    )
      ? locks
      : event.sectorCommitments,
  };
  const stock = inventoryFor(consistentEvent);
  const stockById = new Map(stock.map((entry) => [entry.id, entry]));
  const availability = stockById.get(selected);
  const select = (id: string) => {
    setSelected(id);
    const index = venue.sectors.findIndex((entry) => entry.id === id);
    if (index >= 0) onSelection?.(index);
  };
  const commit = (next: Venue) => {
    setHistory((old) => remember(old, next));
    onChange?.(next);
    setMessage("");
  };
  const applyHistory = (action: typeof undo<Venue>) => {
    const next = action(history);
    setHistory(next);
    onChange?.(next.present);
    setMessage("");
  };
  const transform = (patch: Partial<Element>) =>
    commit(changeElement(venue, selected, patch));
  const editSector = (
    patch: Partial<NonNullable<EventData["sectors"]>[number]>,
  ) =>
    commit({
      ...venue,
      sectors: venue.sectors.map((entry) =>
        entry.id === selected ? { ...entry, ...patch } : entry,
      ),
    });
  const draw = (shape: Shape, x: number, y: number, points?: Point[]) => {
    const id = crypto.randomUUID();
    const base = createElement(id, kind, shape, x, y, points);
    commit(addElement(venue, base));
    setSelected(id);
    setTool("select");
    setVertices([]);
  };
  const closePolygon = () => {
    if (vertices.length < 3) return;
    const xs = vertices.map((p) => p[0]),
      ys = vertices.map((p) => p[1]);
    const w = Math.max(...xs) - Math.min(...xs),
      h = Math.max(...ys) - Math.min(...ys);
    if (w < 14 || h < 14) {
      setMessage("Amplía el polígono antes de cerrarlo.");
      return;
    }
    const x = (Math.max(...xs) + Math.min(...xs)) / 2,
      y = (Math.max(...ys) + Math.min(...ys)) / 2;
    const id = crypto.randomUUID();
    const next = {
      ...createElement(
        id,
        kind,
        "polygon",
        x,
        y,
        vertices.map(([a, b]) => [(a - x) / w, (b - y) / h]),
      ),
      width: w,
      height: h,
    };
    const problem = geometryIssue(next);
    if (problem) {
      setMessage(problem);
      return;
    }
    commit(addElement(venue, next));
    setSelected(id);
    setTool("select");
    setVertices([]);
  };
  const copy = () => {
    if (!item) return;
    const id = crypto.randomUUID();
    const next = addElement(venue, {
      ...item,
      id,
      x: Math.min(item.x + 26, width - item.width / 2 - 2),
      y: Math.min(item.y + 28, height - item.height / 2 - 2),
      name: item.name ? item.name + " copia" : undefined,
    });
    commit({
      ...next,
      sectors: next.sectors.map((entry) =>
        entry.id === id && sector
          ? { ...sector, id, name: sector.name + " copia" }
          : entry,
      ),
    });
    setSelected(id);
  };
  const remove = () => {
    if (!item) return;
    const next = removeElement(venue, item.id, locks);
    if (next === venue) {
      setMessage(
        "Conserva el último sector y los sectores con ventas o reservas.",
      );
      return;
    }
    commit(next);
    setSelected(next.sectors[0]?.id ?? "");
  };
  const start = (
    e: PointerEvent<SVGElement>,
    type: Drag["type"],
    element?: Element,
  ) => {
    if (!svg.current || e.button !== 0) return;
    e.stopPropagation();
    if (edit && tool === "pan") type = "pan";
    if (type !== "pan" && !edit) {
      if (element?.kind === "sector") select(element.id);
      return;
    }
    if (type !== "pan" && tool !== "select") return;
    e.preventDefault();
    if (element && type !== "pan") select(element.id);
    drag.current = {
      type,
      id: element?.id,
      item: element,
      point: pointOf(e, svg.current),
      initial: venue,
      camera: pan,
    };
    svg.current.setPointerCapture(e.pointerId);
  };
  const begin = (e: PointerEvent<SVGSVGElement>) => {
    if (!edit || e.button !== 0) return;
    if (tool === "pan") {
      start(e, "pan");
      return;
    }
    const [x, y] = pointOf(e, e.currentTarget);
    if (tool === "polygon") {
      setVertices((old) => [...old, [x, y]]);
      return;
    }
    if (tool === "rect" || tool === "curve") draw(tool, x, y);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const active = drag.current;
    if (!active) return;
    const [x, y] = pointOf(e, e.currentTarget);
    const dx = x - active.point[0],
      dy = y - active.point[1];
    if (active.type === "pan") {
      setPan(([a, b]) => [a - dx, b - dy]);
      return;
    }
    const base = active.item!;
    const patch =
      active.type === "move"
        ? { x: Math.round(base.x + dx), y: Math.round(base.y + dy) }
        : active.type === "resize"
          ? resizeElement(base, dx, dy)
          : { rotation: rotateElement(base, x, y) };
    setWorking(changeElement(active.initial, base.id, patch));
  };
  const end = () => {
    drag.current = undefined;
    if (working) {
      commit(working);
      setWorking(undefined);
    }
  };
  const cancel = () => {
    drag.current = undefined;
    setWorking(undefined);
  };
  const setActive = (next: Tool) => {
    setTool(next);
    setVertices([]);
    setMessage("");
  };
  const fit = () => {
    setZoom(1);
    setPan([0, 0]);
  };
  const zoomTo = (next: number) => setZoom(Math.max(0.65, Math.min(2.5, next)));
  const modeName = edit ? "Editor de recinto" : "Vista comercial";
  const label = (element: Element) =>
    venue.sectors.find((entry) => entry.id === element.id)?.name ??
    element.name ??
    kinds[element.kind];
  return (
    <section
      className={"venue-pro " + (!edit ? "venue-buyer" : "")}
      aria-label={modeName}
      onKeyDown={(e) => {
        if (
          !edit ||
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement ||
          e.target instanceof HTMLTextAreaElement
        )
          return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          applyHistory(e.shiftKey ? redo : undo);
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
          e.preventDefault();
          applyHistory(redo);
        }
        if (e.key === "Escape") {
          setActive("select");
          cancel();
        }
        if (e.key === "Delete") remove();
      }}
    >
      <div className="venue-pro-top">
        <div>
          <span className="eyebrow">INVENTARIO POR SECTORES</span>
          <h3>{modeName}</h3>
        </div>
        {editable && (
          <div className="venue-modes">
            <button
              className="secondary"
              aria-pressed={edit}
              onClick={() => {
                setMode("edit");
                setActive("select");
              }}
            >
              Edición
            </button>
            <button
              className="secondary"
              aria-pressed={!edit}
              onClick={() => {
                setMode("buyer");
                setActive("select");
                fit();
              }}
            >
              Vista comercial
            </button>
          </div>
        )}
        {edit && (
          <label>
            Plantilla
            <select
              value={venue.plan.template}
              onChange={(e) => {
                const template = e.target.value as Venue["plan"]["template"];
                commit({ ...venue, plan: design(template, venue.sectors) });
                fit();
              }}
            >
              {templates.map((value) => (
                <option key={value} value={value}>
                  {templateNames[value]}
                </option>
              ))}
            </select>
          </label>
        )}
        {edit && onPersist && (
          <button
            className="primary"
            onClick={() => {
              if (issue) {
                setMessage(issue);
                return;
              }
              if (
                clashes.some((c) => !c.intentional) &&
                !confirm(
                  "Hay superposiciones incompatibles. ¿Quieres guardar este borrador de todos modos?",
                )
              )
                return;
              onPersist(venue);
            }}
          >
            <Save size={15} /> Guardar plano local
          </button>
        )}
      </div>
      {edit && <VenueIntelligence venue={venue} locks={locks} category={event.category} notes={event.venueNotes} locationContext={locationContext}
        onApply={(next) => { commit(next); select(next.sectors[0].id!); onPersist?.(next); }}
        renderPreview={(next) => <VenueDesigner key={next.sectors[0].id} event={{
          ...event, sold: 0, revenue: 0, sectorCommitments: undefined, status: "Borrador",
          sectors: next.sectors, venuePlan: next.plan, venue: next.plan.template,
          capacity: next.sectors.reduce((sum, item) => sum + item.capacity, 0),
        }} />}
      />}
      <div className="venue-pro-grid">
        {edit && (
          <div className="venue-tools" aria-label="Herramientas">
            {(
              [
                ["select", MousePointer2, "Seleccionar"],
                ["pan", Hand, "Desplazar"],
                ["rect", Square, "Crear rectángulo"],
                ["polygon", Shapes, "Dibujar polígono"],
                ["curve", RotateCw, "Crear sector curvo"],
              ] as const
            ).map(([value, Icon, name]) => (
              <button
                key={value}
                className="icon-button"
                title={name}
                aria-label={name}
                aria-pressed={tool === value}
                onClick={() => setActive(value)}
              >
                <Icon size={19} />
              </button>
            ))}
            <hr />
            <button
              className="icon-button"
              aria-label="Duplicar elemento"
              title="Duplicar"
              disabled={!item}
              onClick={copy}
            >
              <Copy size={17} />
            </button>
            <button
              className="icon-button"
              aria-label="Eliminar elemento"
              title="Eliminar"
              disabled={!item || used.issued + used.held > 0}
              onClick={remove}
            >
              <Trash2 size={17} />
            </button>
            <hr />
            <button
              className="icon-button"
              aria-label="Deshacer"
              title="Deshacer"
              disabled={!history.past.length}
              onClick={() => applyHistory(undo)}
            >
              <Undo2 size={18} />
            </button>
            <button
              className="icon-button"
              aria-label="Rehacer"
              title="Rehacer"
              disabled={!history.future.length}
              onClick={() => applyHistory(redo)}
            >
              <Redo2 size={18} />
            </button>
          </div>
        )}
        <div className="venue-canvas">
          <div className="venue-canvas-bar">
            <b>{templateNames[venue.plan.template]}</b>
            <button
              className="icon-button"
              aria-label="Alejar plano"
              onClick={() => zoomTo(zoom - 0.15)}
            >
              <Minus size={16} />
            </button>
            <span key={zoom} className="zoom-readout">{Math.round(zoom * 100)} %</span>
            <button
              className="icon-button"
              aria-label="Acercar plano"
              onClick={() => zoomTo(zoom + 0.15)}
            >
              <Plus size={16} />
            </button>
            <button
              className="icon-button"
              aria-label="Ajustar a la vista"
              title="Ajustar a la vista"
              onClick={fit}
            >
              <Maximize size={16} />
            </button>
          </div>
          <svg
            ref={svg}
            className="venue-editor-svg"
            data-tool={edit ? tool : "select"}
            viewBox={[
              (width - width / zoom) / 2 + pan[0],
              (height - height / zoom) / 2 + pan[1],
              width / zoom,
              height / zoom,
            ].join(" ")}
            aria-label="Plano interactivo del recinto"
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={cancel}
          >
            <defs>
              <pattern
                id={grid}
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <path d="M20 0H0V20" fill="none" stroke="#74788c28" />
              </pattern>
            </defs>
            <rect
              width={width}
              height={height}
              rx="16"
              fill="#131419"
              stroke="#777d91"
              strokeDasharray={edit ? "5 6" : undefined}
            />
            {edit && (
              <rect width={width} height={height} fill={`url(#${grid})`} />
            )}
            {venue.plan.elements.map((element) => {
              const entry = venue.sectors.find((s) => s.id === element.id);
              const remaining = stockById.get(element.id)?.available;
              const soldOut =
                element.kind === "sector" && (remaining ?? 0) <= 0;
              const active = selected === element.id;
              const color =
                entry?.color ??
                element.color ??
                (element.kind === "stage" ? "#FFC7AB" : "#9296AB");
              const interactive = edit || element.kind === "sector";
              const warning = clashes.some(
                (c) =>
                  !c.intentional && (c.a === element.id || c.b === element.id),
              );
              return (
                <g
                  key={element.id}
                  transform={`translate(${element.x} ${element.y}) rotate(${element.rotation})`}
                  role={interactive ? "button" : undefined}
                  tabIndex={interactive ? 0 : undefined}
                  aria-label={label(element)}
                  aria-pressed={interactive ? active : undefined}
                  onPointerDown={(e) => {
                    if (edit && tool !== "select" && tool !== "pan") return;
                    start(e, "move", element);
                  }}
                  onKeyDown={(e) => {
                    if (!interactive) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      select(element.id);
                    }
                    const arrows: Record<string, Point> = {
                      ArrowLeft: [-5, 0],
                      ArrowRight: [5, 0],
                      ArrowUp: [0, -5],
                      ArrowDown: [0, 5],
                    };
                    const delta = arrows[e.key];
                    if (edit && delta) {
                      e.preventDefault();
                      commit(
                        changeElement(venue, element.id, {
                          x: element.x + delta[0],
                          y: element.y + delta[1],
                        }),
                      );
                    }
                  }}
                >
                  <title>
                    {label(element)}
                    {entry
                      ? " · " +
                        money(entry.price) +
                        " · " +
                        Math.max(0, remaining ?? 0) +
                        " disponibles"
                      : ""}
                  </title>
                  <path
                    d={pathFor(element)}
                    fill={soldOut ? "#6d6d7b" : color}
                    fillOpacity={
                      active ? 0.37 : element.kind === "aisle" ? 0.12 : 0.22
                    }
                    stroke={warning ? "#FF886F" : active ? "#F4F0E8" : color}
                    strokeWidth={active ? 2.8 : 1.4}
                    strokeDasharray={
                      element.kind === "aisle" ? "6 4" : undefined
                    }
                  />
                  <g
                    transform={`rotate(${-element.rotation})`}
                    pointerEvents="none"
                  >
                    <text
                      y={entry ? -5 : 4}
                      textAnchor="middle"
                      className="venue-map-label"
                    >
                      {label(element).slice(0, 25)}
                    </text>
                    {entry && (
                      <text
                        y="13"
                        textAnchor="middle"
                        className="venue-map-meta"
                      >
                        {edit
                          ? number(entry.capacity) + " plazas"
                          : soldOut
                            ? "Agotado"
                            : money(entry.price)}
                      </text>
                    )}
                  </g>
                  {edit && active && tool === "select" && (
                    <>
                      <line
                        x1="0"
                        x2="0"
                        y1={-element.height / 2}
                        y2={-element.height / 2 - 21}
                        stroke="#F4F0E8"
                      />
                      <circle
                        aria-label="Control de rotación"
                        onPointerDown={(e) => start(e, "rotate", element)}
                        cx="0"
                        cy={-element.height / 2 - 23}
                        r="6"
                        className="venue-handle rotation"
                      />
                      <rect
                        aria-label="Control de tamaño"
                        onPointerDown={(e) => start(e, "resize", element)}
                        x={element.width / 2 - 6}
                        y={element.height / 2 - 6}
                        width="14"
                        height="14"
                        rx="2"
                        className="venue-handle resize"
                      />
                    </>
                  )}
                </g>
              );
            })}
            {vertices.length > 0 && (
              <g pointerEvents="none">
                <polyline
                  points={vertices.map((point) => point.join(",")).join(" ")}
                  stroke="#D8F36A"
                  strokeWidth="2"
                  fill="none"
                />
                {vertices.map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="4" fill="#D8F36A" />
                ))}
              </g>
            )}
          </svg>
          <div className="venue-canvas-help">
            <CircleHelp size={14} />
            {tool === "polygon" && edit
              ? `${vertices.length} vértices · pulsa en el plano y cierra el polígono.`
              : edit
                ? "Selecciona y arrastra · usa los controles para cambiar tamaño o ángulo."
                : "Elige un sector para consultar el precio y la disponibilidad."}
            {tool === "polygon" && edit && (
              <button
                className="secondary"
                disabled={vertices.length < 3}
                onClick={closePolygon}
              >
                Cerrar polígono
              </button>
            )}
          </div>
        </div>
        <aside className="venue-properties beta-fields">
          <h4>{edit ? "Propiedades" : "Sector seleccionado"}</h4>
          {edit && (
            <label>
              Tipo al dibujar
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as Kind)}
              >
                {Object.entries(kinds).map(([value, name]) => (
                  <option value={value} key={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {edit && item ? (
            <>
              <div className="venue-pro-chip">
                {kinds[item.kind]} · {formatShape[item.shape]}
              </div>
              <label>
                Nombre
                <input
                  maxLength={60}
                  value={sector?.name ?? item.name ?? ""}
                  onChange={(e) =>
                    sector
                      ? editSector({ name: e.target.value })
                      : transform({ name: e.target.value })
                  }
                />
              </label>
              {sector && (
                <div className="venue-input-grid">
                  <label>
                    Aforo
                    <input
                      type="number"
                      min={Math.max(1, used.issued + used.held)}
                      value={sector.capacity}
                      onChange={(e) =>
                        editSector({ capacity: e.target.valueAsNumber || 0 })
                      }
                    />
                  </label>
                  <label>
                    Precio (S/)
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      value={sector.price}
                      onChange={(e) =>
                        editSector({ price: e.target.valueAsNumber || 0 })
                      }
                    />
                  </label>
                </div>
              )}
              <label>
                Color
                <input
                  type="color"
                  value={sector?.color ?? item.color ?? "#9296AB"}
                  onChange={(e) =>
                    sector
                      ? editSector({ color: e.target.value })
                      : transform({ color: e.target.value })
                  }
                />
              </label>
              <div className="venue-input-grid">
                {(
                  [
                    ["x", "Posición X"],
                    ["y", "Posición Y"],
                    ["width", "Ancho"],
                    ["height", "Alto"],
                    ["rotation", "Rotación °"],
                  ] as const
                ).map(([key, name]) => (
                  <label key={key}>
                    {name}
                    <input
                      type="number"
                      value={Math.round(item[key])}
                      onChange={(e) =>
                        transform({ [key]: e.target.valueAsNumber || 0 })
                      }
                    />
                  </label>
                ))}
              </div>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={!!item.overlay}
                  onChange={(e) => transform({ overlay: e.target.checked })}
                />{" "}
                Superposición intencional
              </label>
              {sector && (
                <p>
                  {used.issued} emitidas · {used.held} reservas
                </p>
              )}
            </>
          ) : sector ? (
            <>
              <h3>{sector.name}</h3>
              <strong className="venue-price">{money(sector.price)}</strong>
              <p>
                {Math.max(0, availability?.available ?? 0)
                  ? number(availability!.available) + " disponibles"
                  : "Agotado"}{" "}
                · {number(sector.capacity)} plazas
              </p>
            </>
          ) : (
            <p>Selecciona un sector vendible.</p>
          )}
        </aside>
      </div>
      {edit && (message || issue || clashes.length > 0) && (
        <div className="venue-notices" role="status">
          {message && <p>{message}</p>}
          {issue && <p>{issue}</p>}
          {clashes.slice(0, 5).map((clash) => (
            <p
              key={clash.a + clash.b}
              className={clash.intentional ? "venue-note" : "venue-warning"}
            >
              {clash.intentional
                ? "Superposición intencional"
                : "Superposición incompatible"}{" "}
              ·{" "}
              {label(
                venue.plan.elements.find((entry) => entry.id === clash.a)!,
              )}{" "}
              /{" "}
              {label(
                venue.plan.elements.find((entry) => entry.id === clash.b)!,
              )}
            </p>
          ))}
        </div>
      )}
      <div className="venue-pro-foot">
        <div className="venue-pro-legend">
          {venue.sectors.map((entry) => (
            <button
              key={entry.id}
              aria-pressed={selected === entry.id}
              onClick={() => select(entry.id!)}
            >
              <i
                className="sector-swatch"
                style={{ background: entry.color }}
              />
              {entry.name}
            </button>
          ))}
        </div>
        <span>
          <BoxSelect size={15} /> {number(capacity)} plazas ·{" "}
          {edit
            ? money(potential) + " potencial"
            : number(
                stock.reduce(
                  (sum, entry) => sum + Math.max(0, entry.available),
                  0,
                ),
              ) + " disponibles"}
        </span>
      </div>
    </section>
  );
}

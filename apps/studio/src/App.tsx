import { venueStorage, type VenueRecord } from "./venueLibrary";
import { csvDownload } from "./ledger";
import AccountMenu, { initialsFor } from "./components/AccountMenu";
import { StudioProgressBar } from "./components/StudioProgressBar";
import { AforoBrandLockup } from "./components/AforoBrand";
import { StudioSectionSkeleton } from "./components/StudioSectionSkeleton";
import { modules, slug, readLocal } from "./demo";
import Dashboard from "./pages/Dashboard";
import { Fragment, Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  BarChart3,
  Building2,
  CalendarRange,
  Users,
  UsersRound,
  ScanLine,
  SlidersHorizontal,
  PanelLeft,
  Search,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Headphones,
  LayoutDashboard,
  Menu,
  Plus,
  Ticket,
  X,
} from "lucide-react";
import { initialEvents, organizer } from "./data";
import type { EventData } from "./models";
import { CheckItem } from "./components";
import { api, loadWorkspace, type Organization } from "./core";

const loadBuilder = () => import("./pages/Builder");
const loadVenueLibrary = () => import("./pages/VenueLibrary");
const loadOperations = () => import("./pages/Operations");
const loadConnectedOperations = () => import("./pages/ConnectedOperations");
const loadOrganizationSettings = () => import("./pages/OrganizationSettings");
const loadTeamManagement = () => import("./pages/TeamManagement");
const loadEvents = () => import("./pages/Events");
const loadEventDetail = () => import("./pages/EventDetail");

const Builder = lazy(loadBuilder);
const VenueLibrary = lazy(loadVenueLibrary);
const Operations = lazy(loadOperations);
const ConnectedOperations = lazy(loadConnectedOperations);
const OrganizationSettings = lazy(loadOrganizationSettings);
const TeamManagement = lazy(loadTeamManagement);
const Events = lazy(loadEvents);
const EventDetail = lazy(loadEventDetail);

type Page =
  | "inicio"
  | "eventos"
  | "detalle"
  | "crear"
  | "editar"
  | "previa"
  | "operaciones"
  | "recintos";
function readRoute(): { page: Page; id: string } {
  const parts = location.hash.slice(1).split("/");
  return {
    page:
      parts[0] === "eventos"
        ? parts[1]
          ? "detalle"
          : "eventos"
        : parts[0] === "crear" ||
            parts[0] === "editar" ||
            parts[0] === "previa" ||
            parts[0] === "recintos" ||
            parts[0] === "operaciones"
          ? parts[0]
          : "inicio",
    id: parts[1] || "vertice",
  };
}
interface AppProps {
  organizationCore?: Organization;
  initialWorkspace?: Awaited<ReturnType<typeof loadWorkspace>>;
  leaveWorkspace?: () => void;
  openTeam?: () => void;
  openProfile?: () => void;
  switchAccount?: () => void;
  signOut?: () => void;
  accountName?: string;
  accountEmail?: string;
  accountAvatar?: string;
}
export default function App({
  organizationCore,
  initialWorkspace,
  leaveWorkspace,
  openTeam,
  openProfile,
  switchAccount,
  signOut,
  accountName,
  accountEmail,
  accountAvatar,
}: AppProps) {
  const coverOrigin = useRef<DOMRect | undefined>(undefined);
  const [route, setRoute] = useState(readRoute);
  const [events, setEvents] = useState<EventData[]>(() => {
    if (initialWorkspace) return initialWorkspace.events;
    try {
      return (
        JSON.parse(localStorage.getItem("aforo-lab-events") || "null") ||
        initialEvents
      );
    } catch {
      return initialEvents;
    }
  });
  const [venues, setVenues] = useState(() => initialWorkspace?.venues ?? readLocal<VenueRecord[]>(venueStorage, []));
  const [collapsed, setCollapsed] = useState(false);
  const [organization, setOrganization] = useState(
    () => organizationCore?.name ?? readLocal("aforo-organization", { name: "Prisma Producciones" }).name,
  );
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [view, setView] = useState("grid");
  const [tab, setTab] = useState("Resumen");
  const [mobile, setMobile] = useState(false);
  const [modal, setModal] = useState<
    "create" | "notifications" | "help" | "workspace" | null
  >(null);
  const [toast, setToast] = useState("");
  const [period, setPeriod] = useState("Todos los eventos");
  const dialog = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    history.scrollRestoration = "manual";
    const handle = () => {
      const next=readRoute();
      coverOrigin.current = next.page==="detalle"
        ? Array.from(document.querySelectorAll<HTMLElement>(".studio-route [data-cover-id]"))
          .find(node=>node.dataset.coverId===next.id)?.getBoundingClientRect()
        : undefined;
      setRoute(next);
      setTab("Resumen");
      setMobile(false);
      requestAnimationFrame(() =>
        window.scrollTo({ top: 0, behavior: "instant" }),
      );
    };
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, []);
  useEffect(() => {
    if (!organizationCore) localStorage.setItem("aforo-lab-events", JSON.stringify(events));
  }, [events,organizationCore]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        location.hash = "eventos";
        setTimeout(() => searchRef.current?.focus(), 50);
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
  const go = (page: Page, id?: string) => {
    location.hash =
      page === "inicio"
        ? "inicio"
        : page === "detalle"
          ? `eventos/${id}`
          : "eventos";
    setMobile(false);
  };
  const section = modules.find((name) => slug(name) === route.id) ?? "Ventas";
  const open = (path: string) => {
    location.hash = path;
    setMobile(false);
  };
  const openBuilder = () => open("crear");
  const current = events.find((e) => e.id === route.id) || events[0];
  const activeEvent = current as (EventData & {publishedEventId?:string;admitted?:number;pending?:number}) | undefined;
  const [refreshingWorkspace, setRefreshingWorkspace] = useState(false);
  const activeRead = useRef<AbortController | null>(null);
  useEffect(()=>()=>activeRead.current?.abort(),[]);
  const refreshWorkspace=async()=>{
    if (!organizationCore) return;
    activeRead.current?.abort();
    const controller = new AbortController();
    activeRead.current = controller;
    setRefreshingWorkspace(true);
    try {
      const data=await loadWorkspace(organizationCore.id,controller.signal);
      if (controller.signal.aborted) return;
      setEvents(data.events);
      setVenues(data.venues);
    } catch(error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      if (!controller.signal.aborted) setRefreshingWorkspace(false);
    }
  };
  const inform=(error:unknown)=>setToast(error instanceof Error?error.message:"Error de API Core");
  const runEventLifecycle=async(event:EventData,action:'archive'|'restore'|'cancel'|'delete')=>{
    if (!organizationCore) return;
    const promptText = action==='delete'
      ? `¿Eliminar definitivamente "${event.name}"? Solo se permite si no tiene reservas, boletos ni asignaciones.`
      : action==='cancel'
        ? `¿Cancelar el evento "${event.name}"? Se retirará de la cartelera pública y se conservará su historial.`
        : action==='archive'
          ? `¿Archivar "${event.name}"? Se ocultará de la cartelera pública conservando sus registros.`
          : `¿Restaurar "${event.name}" a estado activo?`;
    if (!confirm(promptText)) return;
    try {
      await api('/studio/events/lifecycle',{organizationId:organizationCore.id,id:event.id,action});
      await refreshWorkspace();
      if (action==='delete') go('eventos');
      setToast(action==='delete'?'Evento eliminado.':action==='cancel'?'Evento cancelado y retirado de la cartelera.':action==='archive'?'Evento archivado.':'Evento restaurado.');
    } catch (error) {
      inform(error);
    }
  };
  const visible = events.filter(
    (e) =>
      (filter === "Todos" || e.status === filter) &&
      `${e.name} ${e.place}`
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  const total = events.reduce((a, e) => a + e.revenue, 0);
  const sold = events.reduce((a, e) => a + e.sold, 0);
  const duplicate = (e: EventData) => {
    if (organizationCore) {setToast("Crea un borrador desde el asistente.");return;}
    const copy = {
      ...e,
      id: `copia-${Date.now()}`,
      name: `${e.name} · copia`,
      status: "Borrador" as const,
      sectorCommitments: undefined,
      sold: 0,
      revenue: 0,
    };
    setEvents([...events, copy]);
    setToast("Copia creada como borrador");
    go("detalle", copy.id);
  };
  const download = () => {
    csvDownload("aforo-reporte-demo.csv", [
      ["Evento", "Estado", "Capacidad", "Vendidas", "Ingresos"],
      ...(route.page === "detalle" && current ? [current] : events).map((event) =>
        [event.name, event.status, event.capacity, event.sold, event.revenue],
      ),
    ]);
    setToast("Reporte de demostración descargado");
  };
  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""}`}>
      <StudioProgressBar active={refreshingWorkspace} tone="coral" label="Actualizando espacio de trabajo" />
      <aside className={`sidebar ${mobile ? "is-open" : ""}`}>
        <a className="brand" href="#inicio" aria-label="aforo STUDIO inicio">
          <AforoBrandLockup variant="studio" size={30} loading={refreshingWorkspace} />
        </a>
      <button className="workspace" onClick={() => organizationCore?leaveWorkspace?.():setModal("workspace")}>
          <span className="workspace-avatar">{initialsFor(organization, "AF").slice(0, 1)}</span>
          <span>
            {organization}
            <small>Espacio de trabajo</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <span className="nav-label">ESPACIO DE TRABAJO</span>
        <nav aria-label="Navegación principal de Studio">
          <button
            type="button"
            title="Resumen"
            className={route.page === "inicio" ? "active" : ""}
            onClick={() => go("inicio")}
          >
            <LayoutDashboard size={18} strokeWidth={1.85} aria-hidden="true" />
            <span>Resumen</span>
          </button>
          <button
            type="button"
            title="Eventos"
            className={
              ["eventos", "detalle", "crear", "editar", "previa"].includes(
                route.page,
              )
                ? "active"
                : ""
            }
            onMouseEnter={() => { void loadEvents(); void loadBuilder(); }}
            onFocus={() => { void loadEvents(); void loadBuilder(); }}
            onClick={() => go("eventos")}
          >
            <CalendarRange size={18} strokeWidth={1.85} aria-hidden="true" />
            <span>Eventos</span>
            <span className="nav-count">{events.length}</span>
          </button>
          <button
            type="button"
            aria-label="Recintos"
            title="Recintos"
            className={route.page === "recintos" ? "active" : ""}
            onMouseEnter={() => { void loadVenueLibrary(); }}
            onFocus={() => { void loadVenueLibrary(); }}
            onClick={() => open("recintos")}
          >
            <Building2 size={18} strokeWidth={1.85} aria-hidden="true" />
            <span>Recintos</span>
          </button>
          {modules.map((name, i) => {
            const Icon = [
              BarChart3,
              Ticket,
              Users,
              ScanLine,
              UsersRound,
              SlidersHorizontal,
            ][i];
            const prefetchModule = () => {
              if (name === "Ventas" || !organizationCore) void loadOperations();
              else if (name === "Equipo") void loadTeamManagement();
              else if (name === "Configuración") void loadOrganizationSettings();
              else void loadConnectedOperations();
            };
            return (
              <Fragment key={name}>
                {i === 4 && (
                  <span className="nav-label beta-admin">ADMINISTRACIÓN</span>
                )}
                <button
                  type="button"
                  aria-label={name}
                  title={name}
                  className={
                    route.page === "operaciones" && section === name
                      ? "active"
                      : ""
                  }
                  onMouseEnter={prefetchModule}
                  onFocus={prefetchModule}
                  onClick={() => open("operaciones/" + slug(name))}
                >
                  <Icon size={18} strokeWidth={1.85} aria-hidden="true" />
                  <span>{name}</span>
                </button>
              </Fragment>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-block">
            <span className="tiny-wave">
              <AudioLines size={22} />
            </span>
            <h4>
              Detrás de un gran evento,
              <br />
              hay un gran equipo.
            </h4>
            <button onClick={() => setModal("help")}>
              Estamos para ayudarte <Headphones size={15} />
            </button>
          </div>
          {organizationCore ? (
            <AccountMenu
              placement="sidebar"
              name={accountName}
              email={accountEmail}
              roleLabel="Organizador"
              avatar={accountAvatar}
              onProfile={openProfile}
              onSwitchOrganization={leaveWorkspace}
              onSwitchAccount={switchAccount ?? signOut}
              onSignOut={signOut}
            />
          ) : <button className="profile" onClick={() => setModal("workspace")}>
            <span className="avatar">{organizer.initials}</span>
            <span>
              {organizer.name}
              <small>Organizadora</small>
            </span>
            <ChevronDown size={15} />
          </button>}
          <div className="lab-label">
            <span />
            LABORATORIO DE DISEÑO
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="sidebar-scrim"
          onClick={() => setMobile(false)}
          aria-label="Cerrar navegación"
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button collapse-toggle"
              aria-label={
                collapsed ? "Expandir barra lateral" : "Contraer barra lateral"
              }
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeft size={19} />
            </button>
            <button
              className="icon-button mobile-toggle"
              aria-label="Abrir navegación"
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={21} />
            </button>
            <span>Espacio de trabajo</span>
            <ChevronRight size={13} />
            <b>
              {route.page === "inicio"
                ? "Inicio"
                : route.page === "eventos"
                  ? "Mis eventos"
                  : route.page === "recintos" ? "Recintos"
                    : route.page === "operaciones" ? section
                    : route.page === "crear"
                      ? "Crear evento"
                      : current?.name ?? "Eventos"}
            </b>
          </div>
          <div className="top-actions">
            <button
              className="secondary admin-search"
              onClick={() => {
                go("eventos");
                setTimeout(() => searchRef.current?.focus(), 60);
              }}
            >
              <Search size={15} /> Buscar
            </button>
            <span className="demo-mark">Entorno de demostración</span>
            <button
              className="icon-button notification"
              aria-label="Ver notificaciones"
              onClick={() => setModal("notifications")}
            >
              <Bell size={18} />
              <i />
            </button>
            <span className="top-divider" />
            {organizationCore ? (
              <AccountMenu
                placement="topbar"
                name={accountName}
                email={accountEmail}
                roleLabel="Organizador"
                avatar={accountAvatar}
                onProfile={openProfile}
                onSwitchOrganization={leaveWorkspace}
                onSwitchAccount={switchAccount ?? signOut}
                onSignOut={signOut}
              />
            ) : (
              <span className="avatar small">{organizer.initials}</span>
            )}
          </div>
        </header>
        <main key={route.page + "/" + route.id} className="studio-route">
          {organizationCore && route.page === "detalle" && activeEvent && (
            <section className="beta-panel connected-detail-bar" aria-label="Acciones conectadas del evento">
              <div className="connected-detail-top">
                <div className="connected-detail-actions">
                  <button type="button" className="secondary" onClick={() => void refreshWorkspace().catch(inform)}>
                    Actualizar datos
                  </button>
                  {!activeEvent.publishedEventId && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => {
                        void api("/studio/publish", { organizationId: organizationCore.id, id: activeEvent.id })
                          .then(refreshWorkspace)
                          .then(() => setToast("Evento publicado"))
                          .catch(inform);
                      }}
                    >
                      Publicar evento
                    </button>
                  )}
                </div>
                {activeEvent.publishedEventId && (
                  <p className="connected-detail-metrics">
                    Ventas simuladas: <strong>{activeEvent.sold}</strong> · Reservas:{" "}
                    <strong>{activeEvent.pending}</strong> · Admisiones:{" "}
                    <strong>{activeEvent.admitted}</strong> · Recaudación simulada:{" "}
                    <strong>S/ {activeEvent.revenue.toFixed(2)}</strong>
                  </p>
                )}
              </div>
              {activeEvent.publishedEventId && (
                <form
                  className="ops-toolbar connected-inline-assign"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = event.currentTarget;
                    const data = new FormData(form);
                    void api("/studio/assignments", {
                      organizationId: organizationCore.id,
                      eventId: activeEvent.id,
                      email: data.get("email"),
                      gate: data.get("gate"),
                      sectorId: data.get("sector"),
                    })
                      .then(() => {
                        form.reset();
                        setToast("Puerta asignada");
                      })
                      .catch(inform);
                  }}
                >
                  <label>
                    Operador
                    <input name="email" type="email" required placeholder="operador@ejemplo.com" />
                  </label>
                  <label>
                    Puerta
                    <input name="gate" required placeholder="Puerta Principal" />
                  </label>
                  <label>
                    Sector
                    <select name="sector" className="studio-select" required>
                      {activeEvent.sectors?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="submit" className="secondary">
                    Asignar puerta
                  </button>
                </form>
              )}
            </section>
          )}
          {route.page === "recintos" && <Suspense fallback={<StudioSectionSkeleton kind="cards" />}>
            <VenueLibrary venues={venues} events={events} onEvent={(id) => go("detalle", id)}
            organizationId={organizationCore?.id} onSave={async (venue) => {
              if (organizationCore) {
                await api("/studio/venues",{organizationId:organizationCore.id,id:venue.id,details:venue});
                await refreshWorkspace();
                return;
              }
              const next = venues.some((item) => item.id === venue.id)
                ? venues.map((item) => item.id === venue.id ? venue : item) : [...venues, venue];
              localStorage.setItem(venueStorage, JSON.stringify(next));
              setVenues(next);
            }} />
          </Suspense>}
          {(!organizationCore || section==="Ventas") && route.page === "operaciones" && (
            <Suspense fallback={<StudioSectionSkeleton kind={section==="Ventas"?"sales":"cards"} />}>
            <Operations
              key={section}
              section={section}
              events={events}
              onOrganization={setOrganization}
            />
            </Suspense>
          )}
          {organizationCore && section!=="Ventas" && route.page==="operaciones" && <>
            {section==="Equipo" && (
              <Suspense fallback={<StudioSectionSkeleton kind="table" />}>
              <TeamManagement
                organizationId={organizationCore.id}
                organizationName={organization}
                events={events}
                onRefreshWorkspace={refreshWorkspace}
              />
              </Suspense>
            )}
            {section==="Configuración" && (
              <Suspense fallback={<StudioSectionSkeleton kind="detail" />}>
              <OrganizationSettings
                organizationId={organizationCore.id}
                organizationName={organization}
                eventsCount={events.length}
                publishedCount={events.filter((e) => Boolean((e as EventData & { publishedEventId?: string }).publishedEventId)).length}
                venuesCount={venues.length}
                accountName={accountName}
                accountEmail={accountEmail}
                accountAvatar={accountAvatar}
                onOrganizationRenamed={setOrganization}
                onOpenProfile={openProfile}
              />
              </Suspense>
            )}
            {(section==="Entradas" || section==="Audiencia" || section==="Accesos") &&
              <Suspense fallback={<StudioSectionSkeleton kind="table" />}>
              <ConnectedOperations key={section} section={section} organizationId={organizationCore.id} events={events} openTeam={openTeam}/>
              </Suspense>}
          </>}
          {(route.page === "crear" || (current && ["editar", "previa"].includes(route.page))) && (
            <Suspense fallback={<StudioSectionSkeleton kind="builder" />}>
            <Builder
              accountEmail={accountEmail}
              key={route.page + route.id}
              source={route.page === "crear" ? undefined : current}
              venues={venues}
              organizationId={organizationCore?.id}
              preview={route.page === "previa"}
              initialStep={
                route.page === "editar" && location.hash.endsWith("/recinto")
                  ? 3
                  : 0
              }
              onBack={() =>
                route.page === "crear"
                  ? go("eventos")
                  : go("detalle", current?.id)
              }
              onSave={async (item,publish) => {
                if (organizationCore) {
                  const {connectedOrders,connectedAttendance,sectorCommitments,...details}=item;
                  const row=await api<{id:string}>("/studio/events",{organizationId:organizationCore.id,id:item.id,details});
                  if (publish) await api("/studio/publish",{organizationId:organizationCore.id,id:row.id});
                  await refreshWorkspace();
                  go("detalle",row.id);
                  return;
                }
                const next = events.some((e) => e.id === item.id)
                  ? events.map((e) => (e.id === item.id ? item : e))
                  : [...events, item];
                localStorage.setItem("aforo-lab-events", JSON.stringify(next));
                setEvents(next);
                go("detalle", item.id);
              }}
            />
            </Suspense>
          )}
          {route.page === "inicio" && (
            <Dashboard
              events={events}
              period={period}
              setPeriod={setPeriod}
              total={total}
              sold={sold}
              go={go}
              setModal={openBuilder}
              duplicate={duplicate}
              accountName={accountName}
            />
          )}
          {route.page === "eventos" && (
            <Suspense fallback={<StudioSectionSkeleton kind="cards" />}>
            <Events
              events={events}
              filter={filter}
              setFilter={setFilter}
              query={query}
              setQuery={setQuery}
              view={view}
              setView={setView}
              visible={visible}
              searchRef={searchRef}
              go={go}
              setModal={openBuilder}
              duplicate={duplicate}
              loading={refreshingWorkspace}
              onRefresh={organizationCore ? () => void refreshWorkspace().catch(inform) : undefined}
            />
            </Suspense>
          )}
          {route.page === "detalle" && current && (
            <Suspense fallback={<StudioSectionSkeleton kind="detail" />}>
            <EventDetail
              origin={coverOrigin.current}
              key={current.id}
              current={current}
              connected={Boolean(organizationCore)}
              go={go}
              download={download}
              tab={tab}
              setTab={setTab}
              onEdit={() => open("editar/" + current.id)}
              onPreview={() => open("previa/" + current.id)}
              stateControl={
                organizationCore ? (
                  <>
                    <span className="pill">{current.status}</span>
                    {current.lifecycleStatus === 'active' || !current.lifecycleStatus ? (
                      <>
                        <button type="button" className="secondary" onClick={() => void runEventLifecycle(current, 'archive')}>
                          Archivar
                        </button>
                        <button type="button" className="secondary" onClick={() => void runEventLifecycle(current, 'cancel')}>
                          Cancelar evento
                        </button>
                      </>
                    ) : (
                      <button type="button" className="secondary" onClick={() => void runEventLifecycle(current, 'restore')}>
                        Restaurar
                      </button>
                    )}
                    <button type="button" className="secondary" onClick={() => void runEventLifecycle(current, 'delete')}>
                      Eliminar
                    </button>
                  </>
                ) : <label>
                  Estado{" "}
                  <select
                    aria-label="Cambiar estado"
                    value={current.status}
                    onChange={(e) => {
                      const status = e.target.value as EventData["status"];
                      if (
                        status === "En venta" &&
                        current.status === "Borrador"
                      ) {
                        open("editar/" + current.id);
                        return;
                      }
                      if (confirm("¿Confirmas el cambio de estado en la demo?"))
                        setEvents(
                          events.map((item) =>
                            item.id === current.id ? { ...item, status } : item,
                          ),
                        );
                    }}
                  >
                    {[
                      "En venta",
                      "Borrador",
                      "Agotado",
                      "Finalizado",
                      "Cancelado",
                    ].map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
              }
            />
            </Suspense>
          )}
          <footer>
            <span>Hecho para quienes hacen que suceda.</span>
            <span>
              AFORO Studio <i /> Perú
            </span>
          </footer>
        </main>
      </div>
      <dialog
        ref={dialog}
        onCancel={() => setModal(null)}
        onClick={(e) => {
          if (e.target === dialog.current) setModal(null);
        }}
      >
        <button
          className="dialog-close icon-button"
          aria-label="Cerrar ventana"
          onClick={() => setModal(null)}
        >
          <X size={20} />
        </button>
        {modal === "create" ? (
          <>
            <span className="eyebrow">UNA NUEVA EXPERIENCIA</span>
            <h2>Todo empieza con una idea.</h2>
            <p>Crea un borrador para empezar a darle forma a tu evento.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const d = String(fd.get("date"));
                const n: EventData = {
                  id: `evento-${Date.now()}`,
                  name: String(fd.get("name")).trim(),
                  place: String(fd.get("place")).trim(),
                  date: d,
                  status: "Borrador",
                  capacity: Number(fd.get("capacity")),
                  sold: 0,
                  revenue: 0,
                  theme: String(fd.get("theme")),
                  day: d.slice(8),
                  month: new Date(d + "T12:00:00")
                    .toLocaleDateString("es-PE", { month: "short" })
                    .replace(".", "")
                    .toUpperCase(),
                };
                setEvents([...events, n]);
                setModal(null);
                go("detalle", n.id);
                setToast("Tu nuevo borrador está listo");
              }}
            >
              <label>
                Nombre del evento
                <input
                  name="name"
                  required
                  maxLength={65}
                  placeholder="¿Cómo se llamará tu próximo evento?"
                />
              </label>
              <div className="form-row">
                <label>
                  Fecha
                  <input name="date" type="date" required min="2026-11-19" />
                </label>
                <label>
                  Capacidad
                  <input
                    name="capacity"
                    type="number"
                    min="1"
                    max="100000"
                    defaultValue="1000"
                    required
                  />
                </label>
              </div>
              <label>
                Recinto o ciudad
                <input
                  name="place"
                  required
                  maxLength={90}
                  placeholder="El lugar donde sucederá"
                />
              </label>
              <label>
                Identidad de demostración
                <select name="theme">
                  <option value="vertice">Lima / Geometría</option>
                  <option value="ritmo">Terracota / Montañas</option>
                  <option value="indie">Rosa / Órbitas</option>
                  <option value="electro">Violeta / Frecuencias</option>
                </select>
              </label>
              <p className="form-note">
                Se guarda en este navegador. Prototipo sin publicación real.
              </p>
              <button className="primary" type="submit">
                <Plus size={16} />
                Crear borrador
              </button>
            </form>
          </>
        ) : modal === "notifications" ? (
          <>
            <span className="eyebrow">AL DÍA CON TU OPERACIÓN</span>
            <h2>Notificaciones</h2>
            <div className="notification-item">
              <Ticket />
              <div>
                <b>Vértice ya alcanzó el 76 % de su aforo</b>
                <p>Quedan 1,080 lugares para vivir el festival.</p>
                <small>Información de demostración</small>
              </div>
            </div>
            <div className="notification-item">
              <CalendarDays />
              <div>
                <b>Indie Nights está casi listo</b>
                <p>Continúa con la revisión del borrador.</p>
                <button
                  className="text-button"
                  onClick={() => {
                    setModal(null);
                    go("detalle", "indie");
                  }}
                >
                  Ir al evento
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        ) : modal === "help" ? (
          <>
            <Headphones className="modal-icon" />
            <h2>El equipo detrás de tu equipo.</h2>
            <p>
              Explora el laboratorio: crea un borrador, consulta ventas o revisa
              la ocupación por sectores.
            </p>
            <div className="help-instructions">
              <CheckItem>Inicio: el pulso general de tus eventos</CheckItem>
              <CheckItem>Mis eventos: busca, filtra y administra</CheckItem>
              <CheckItem>Detalle: ventas, sectores y asistencia</CheckItem>
            </div>
            <p>
              Los datos son simulados. Los borradores se guardan solo en este
              navegador.
            </p>
          </>
        ) : (
          <>
            <span className="eyebrow">TU ESPACIO DE TRABAJO</span>
            <h2>Prisma Producciones</h2>
            <div className="workspace-detail">
              <span className="avatar">{organizer.initials}</span>
              <div>
                <b>{organizer.name}</b>
                <p>Organizadora · acceso de demostración</p>
              </div>
              <Check size={20} />
            </div>
            <p>
              Estás explorando AFORO Studio Design Lab. No se requiere una
              cuenta ni autenticación.
            </p>
            <button
              className="secondary"
              onClick={() => {
                setEvents(initialEvents);
                setModal(null);
                setQuery("");
                setFilter("Todos");
                go("inicio");
                setToast("Datos iniciales restaurados");
              }}
            >
              Restaurar datos de demostración
            </button>
          </>
        )}
      </dialog>
      {toast && (
        <div key={toast} className="toast" role="status">
          <Check size={17} />
          {toast}
          <button aria-label="Cerrar aviso" onClick={() => setToast("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

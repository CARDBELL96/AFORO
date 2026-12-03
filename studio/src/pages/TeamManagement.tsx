import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  RefreshCw,
  ScanLine,
  Search,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api } from "../core";
import type { EventData } from "../models";
import { initialsFor } from "../components/AccountMenu";
import "./connected-operations.css";
import TeamInvitations from './TeamInvitations';

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: "ORGANIZER" | "GATE_OPERATOR";
  suspended: boolean;
  revoked: boolean;
};
type PostAssignment={id:string;memberId:string;eventId:string;gate:string;sectorId:string;revokedAt:string|null};

export function memberStatus(member: TeamMember): "Activo" | "Suspendido" | "Revocado" {
  return member.revoked ? "Revocado" : member.suspended ? "Suspendido" : "Activo";
}

export function summarizeTeam(members: TeamMember[]) {
  let active = 0;
  let suspended = 0;
  let revoked = 0;
  let operators = 0;
  for (const m of members) {
    if (m.role === "GATE_OPERATOR") operators++;
    if (m.revoked) revoked++;
    else if (m.suspended) suspended++;
    else active++;
  }
  return { total: members.length, active, suspended, revoked, operators };
}

interface TeamManagementProps {
  organizationId: string;
  organizationName: string;
  events: EventData[];
  onRefreshWorkspace?: () => Promise<void>;
}

export default function TeamManagement({
  organizationId,
  organizationName,
  events,
  onRefreshWorkspace,
}: TeamManagementProps) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [assignments,setAssignments]=useState<PostAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [eventId, setEventId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<TeamMember | null>(null);
  const [revokePost,setRevokePost]=useState<PostAssignment|null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const published = useMemo(() => events.filter((e) => Boolean(e.publishedEventId)), [events]);
  const selectedEvent = published.find((e) => e.id === eventId);
  const sectors = selectedEvent?.sectors ?? [];

  const loadMembers = async () => {
    setLoading(true);
    setError("");
    try {
      const [list,posts]=await Promise.all([
        api<TeamMember[]>("/studio/team",{organizationId}),
        api<PostAssignment[]>("/studio/assignments/list",{organizationId}),
      ]);
      setMembers(list);
      setAssignments(posts);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo consultar el equipo.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMembers();
  }, [organizationId]);

  useEffect(() => {
    if (revokeTarget||revokePost) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [revokeTarget,revokePost]);
  function closeConfirmation(){setRevokeTarget(null);setRevokePost(null);}

  const stats = useMemo(() => summarizeTeam(members), [members]);
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return members.filter(
      (m) =>
        (!statusFilter || memberStatus(m) === statusFilter) &&
        (!q || `${m.name} ${m.email}`.toLocaleLowerCase().includes(q)),
    );
  }, [members, query, statusFilter]);

  async function toggleSuspend(member: TeamMember) {
    setBusyId(member.id);
    setError("");
    setNotice("");
    try {
      await api("/studio/team/status", {
        organizationId,
        memberId: member.id,
        suspended: !member.suspended,
      });
      await loadMembers();
      setNotice(
        member.suspended
          ? `Acceso reactivado para ${member.name}.`
          : `Acceso suspendido temporalmente para ${member.name}.`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo actualizar el estado.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRevoke() {
    if (!revokeTarget) return;
    const target = revokeTarget;
    setRevokeTarget(null);
    setBusyId(target.id);
    setError("");
    setNotice("");
    try {
      await api("/studio/team/status", {
        organizationId,
        memberId: target.id,
        suspended: true,
        revoke: true,
      });
      await loadMembers();
      setNotice(`Membresía de ${target.name} revocada definitivamente.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo revocar la membresía.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setAssigning(true);
    setError("");
    setNotice("");
    try {
      await api("/studio/assignments", { ...data, organizationId });
      await loadMembers();
      await onRefreshWorkspace?.();
      form.reset();
      setEventId("");
      setNotice("Puesto asignado. El operador ya puede consultarlo en AFORO Access.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo asignar el puesto.");
    } finally {
      setAssigning(false);
    }
  }

  async function revokeAssignment(post:PostAssignment){
    setRevokePost(null);
    setBusyId(post.id);setError("");setNotice("");
    try{
      await api("/studio/assignments/revoke",{organizationId,assignmentId:post.id});
      await loadMembers();
      setNotice("Asignación revocada.");
    }catch(reason){setError(reason instanceof Error?reason.message:"No se pudo revocar la asignación.");}
    finally{setBusyId(null);}
  }
  return (
    <section className="studio-module" aria-label="Gestión de equipo">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <Users size={12} aria-hidden="true" /> ADMINISTRACIÓN DE COLABORADORES
          </span>
          <h1>
            Equipo<span>.</span>
          </h1>
          <p>{organizationName} · Membresías activas y asignación de operadores de AFORO Access</p>
        </div>
        <div className="page-heading-actions">
          <button
            type="button"
            className="secondary"
            disabled={loading}
            onClick={() => void loadMembers()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {loading ? "Actualizando…" : "Actualizar"}
          </button>
        </div>
      </div>

      {error && (
        <p className="studio-banner studio-banner-error" role="alert">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {notice && (
        <p className="studio-banner studio-banner-ok" role="status">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>{notice}</span>
        </p>
      )}

      <div className="ops-metrics">
        <div>
          <small>Colaboradores</small>
          <strong>{stats.total}</strong>
        </div>
        <div>
          <small>Activos</small>
          <strong>{stats.active}</strong>
        </div>
        <div>
          <small>Suspendidos / Revocados</small>
          <strong>{stats.suspended + stats.revoked}</strong>
        </div>
        <div>
          <small>Eventos publicados</small>
          <strong>{published.length}</strong>
        </div>
      </div>

      <div className="studio-split-grid">
        <section className="beta-panel studio-panel-main">
          <div className="ops-heading">
            <h2>
              <Users size={16} aria-hidden="true" /> Colaboradores ({filtered.length})
            </h2>
          </div>

          <div className="ops-toolbar">
            <label className="ops-search">
              Buscar colaborador
              <span className="input-with-icon">
                <Search size={14} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Nombre o correo electrónico"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </span>
            </label>
            <label>
              Estado
              <select
                className="studio-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Todos los estados</option>
                <option value="Activo">Activo</option>
                <option value="Suspendido">Suspendido</option>
                <option value="Revocado">Revocado</option>
              </select>
            </label>
          </div>

          {loading && !members.length ? (
            <p className="ops-empty" role="status">
              Cargando colaboradores de la organización…
            </p>
          ) : !filtered.length ? (
            <div className="ops-empty">
              <Search size={18} aria-hidden="true" />
              <p>No hay colaboradores que coincidan con los filtros actuales.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="team-table">
                <thead>
                  <tr>
                    <th scope="col">Colaborador</th>
                    <th scope="col">Rol</th>
                    <th scope="col">Estado</th>
                    <th scope="col" className="col-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((member) => {
                    const state = memberStatus(member);
                    const isBusy = busyId === member.id;
                    return (
                      <tr key={member.id}>
                        <td>
                          <div className="member-cell">
                            <span className="avatar" aria-hidden="true">
                              {initialsFor(member.name, member.email)}
                            </span>
                            <div className="member-meta">
                              <strong>{member.name}</strong>
                              <small>{member.email}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="role-chip" data-role={member.role}>
                            {member.role === "ORGANIZER" ? "Organizador" : "Operador"}
                          </span>
                        </td>
                        <td>
                          <span className="ops-pill" data-state={state}>
                            {state}
                          </span>
                        </td>
                        <td className="col-actions">
                          {member.role === "GATE_OPERATOR" && !member.revoked ? (
                            <div className="row-actions">
                              <button
                                type="button"
                                className="secondary btn-compact"
                                disabled={isBusy}
                                onClick={() => void toggleSuspend(member)}
                              >
                                {member.suspended ? (
                                  <>
                                    <UserCheck size={13} aria-hidden="true" /> Reactivar
                                  </>
                                ) : (
                                  <>
                                    <UserMinus size={13} aria-hidden="true" /> Suspender
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                className="danger-button btn-compact"
                                disabled={isBusy}
                                onClick={() => setRevokeTarget(member)}
                              >
                                Revocar
                              </button>
                            </div>
                          ) : (
                            <span className="muted-caption">
                              {member.role === "ORGANIZER"
                                ? "Titular de organización"
                                : "Revocación definitiva"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="beta-panel studio-panel-side">
          <div className="ops-heading">
            <h2>
              <ScanLine size={16} aria-hidden="true" /> Asignar operador a puerta
            </h2>
          </div>
          <p className="panel-intro">
            Asigna una cuenta AFORO verificada como operador de puerta para un evento y sector
            publicados.
          </p>

          {published.length ? (
            <form className="studio-form" onSubmit={handleAssign}>
              <label>
                Correo del operador
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="operador@ejemplo.com"
                  autoComplete="email"
                />
              </label>
              <label>
                Evento publicado
                <select
                  name="eventId"
                  className="studio-select"
                  value={eventId}
                  required
                  onChange={(e) => setEventId(e.target.value)}
                >
                  <option value="">Selecciona un evento</option>
                  {published.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="studio-form-row">
                <label>
                  Puerta
                  <input
                    name="gate"
                    required
                    maxLength={120}
                    placeholder="Ej. Puerta Principal"
                  />
                </label>
                <label>
                  Sector
                  <select
                    key={eventId}
                    name="sectorId"
                    className="studio-select"
                    required
                    disabled={!eventId}
                  >
                    <option value="">
                      {eventId ? "Selecciona un sector" : "Elige un evento primero"}
                    </option>
                    {sectors.map(
                      (s) =>
                        s.id && (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ),
                    )}
                  </select>
                </label>
              </div>
              <button type="submit" className="primary" disabled={assigning}>
                <UserPlus size={15} aria-hidden="true" />
                {assigning ? "Asignando puesto…" : "Asignar puesto"}
              </button>
            </form>
          ) : (
            <div className="ops-empty">
              <p>Publica al menos un evento con sectores para asignar operadores en AFORO Access.</p>
            </div>
          )}

          <p className="panel-footnote">
            Nota: Las invitaciones a cuentas aún no registradas y los roles granulares adicionales
            requieren ampliación de API Core.
          </p>
        </aside>
      </div>

      <TeamInvitations key={organizationId} organizationId={organizationId}/>
      <section className="connected-ops" aria-labelledby="team-posts">
        <h3 id="team-posts">Puestos asignados</h3>
        {!assignments.length&&!loading&&<p>No hay puestos registrados.</p>}
        {assignments.map(post=>{
          const member=members.find(item=>item.id===post.memberId);
          const event=published.find(item=>item.id===post.eventId);
          return <article className="connected-detail" key={post.id}>
            <strong>{post.gate} · {event?.sectors?.find(item=>item.id===post.sectorId)?.name??post.sectorId}</strong>
            <p>{event?.name??post.eventId} · {member?.name??post.memberId}</p>
            <p>{post.revokedAt?"Revocado":member?.suspended||member?.revoked?"Inhabilitado por membresía":"Activo"}</p>
            {!post.revokedAt&&<button className="secondary" disabled={busyId!==null} onClick={()=>setRevokePost(post)}>Revocar puesto</button>}
          </article>;
        })}
      </section>
      <dialog
        ref={dialogRef}
        className="studio-confirm-dialog"
        aria-labelledby="revoke-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          closeConfirmation();
        }}
      >
        <div className="studio-dialog-head">
          <h3 id="revoke-dialog-title">Revocar acceso definitivamente</h3>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar confirmación"
            onClick={closeConfirmation}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {revokePost?<p>¿Confirmas revocar el puesto <strong>{revokePost.gate}</strong>? El historial de la puerta se conserva.</p>:<p>
          ¿Confirmas revocar la membresía de <strong>{revokeTarget?.name}</strong> (
          {revokeTarget?.email})? Esta acción bloquea permanentemente su acceso a la organización y
          no puede revertirse; el historial de auditoría se conserva en PostgreSQL.
        </p>}
        <div className="studio-dialog-actions">
          <button type="button" className="secondary" onClick={closeConfirmation}>
            Cancelar
          </button>
          <button type="button" className="danger-button" onClick={() => void (revokePost?revokeAssignment(revokePost):confirmRevoke())}>
            Revocar definitivamente
          </button>
        </div>
      </dialog>
    </section>
  );
}

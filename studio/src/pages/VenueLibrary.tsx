import { useState } from "react";
import type { EventData } from "../models";
import { VenuePhoto, uploadImage } from "../media";
import { reusablePlan, venueTypes, type VenueRecord } from "../venueLibrary";
import { pathFor, width, height } from "../venue";
import { LocationPicker, LocationSummary } from "./LocationPicker";

const blank = (): VenueRecord => ({
  id: "", location: { name: "", address: "", city: "", country: "", source: "manual" },
  type: "Otro", reference: "", accesses: "", services: "", notes: "",
});

export default function VenueLibrary({ venues, events, onSave, onEvent, organizationId }: {
  venues: VenueRecord[]; events: EventData[]; onSave(value: VenueRecord): void | Promise<void>; onEvent(id: string): void;
  organizationId?:string;
}) {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<VenueRecord>();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const filtered = venues.filter((venue) => [venue.location.name, venue.location.city, venue.location.address, venue.type].join(" ").toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")));
  const associated = events.filter((event) => draft?.id && event.venueId === draft.id);
  const patch = (data: Partial<VenueRecord>) => setDraft((old) => old ? { ...old, ...data } : old);
  const close = () => { setDraft(undefined); setEditing(false); setMessage(""); };
  return <>
    <div className="page-heading"><div><h1>Recintos<span>.</span></h1><p>Biblioteca de espacios y recursos logísticos.</p></div>
      <button type="button" className="primary" disabled={uploading} onClick={() => { setDraft(blank()); setEditing(true); setMessage(""); }}>Nuevo recinto</button>
    </div>
    {!draft ? <section className="beta-panel beta-fields">
      <label>Buscar recinto<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre, dirección, ciudad o tipo" /></label>
      <div className="geo-list">{filtered.map((venue) => <button type="button" className="secondary" key={venue.id} onClick={() => setDraft(venue)}>
        <strong>{venue.location.name}</strong><span>{venue.type} · {venue.location.city}</span>
      </button>)}</div>
      {!filtered.length && <p>{venues.length ? "No hay coincidencias." : "Todavía no hay recintos registrados."}</p>}
    </section> : <section className="beta-panel geo-record">
      <button type="button" className="text-button" disabled={uploading} onClick={close}>Volver a recintos</button>
      <h2>{draft.location.name || "Nuevo recinto"}</h2>
      {editing ? <>
        <LocationPicker key={draft.id || "new"} initial={draft.location} library onConfirm={(location) => { patch({ location }); setMessage("Ficha geográfica confirmada."); }} />
        <div className="beta-fields beta-two">
          <label>Tipo<select value={draft.type} onChange={(e) => patch({ type: e.target.value as VenueRecord["type"] })}>
            {venueTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
          <label>Capacidad referencial<input type="number" min={1} max={100000} step={1} value={draft.capacity ?? ""}
            onChange={(e) => patch({ capacity: e.target.value === "" ? undefined : Number(e.target.value) })} /></label>
          {([["reference", "Referencia geográfica"], ["accesses", "Accesos y salidas"], ["services", "Servicios"], ["notes", "Anotaciones logísticas"]] as const)
            .map(([key, label]) => <label key={key}>{label}<textarea rows={2} maxLength={800} value={draft[key]}
              onChange={(e) => patch({ [key]: e.target.value })} /></label>)}
          <label>Agregar fotografía propia<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || (draft.photos?.length ?? 0) >= 6} onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = ""; setUploading(true);
            try {
              const photo = await uploadImage(file,organizationId);
              setDraft((old) => old ? { ...old, photos: [...(old.photos ?? []), photo] } : old);
              setMessage("Fotografía lista para guardar.");
            } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo cargar la foto."); }
            finally { setUploading(false); }
          }} /></label>
          <label>Copiar geometría de un evento<select value="" onChange={(e) => {
            const event = events.find((item) => item.id === e.target.value);
            if (!event) return;
            if (draft.plan && !confirm("¿Reemplazar la geometría guardada en esta ficha?")) return;
            patch({ plan: reusablePlan(event) });
          }}><option value="">Seleccionar plano</option>
            {events.filter((event) => event.venuePlan).map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
          </select></label>
        </div>
        <button type="button" className="primary" disabled={uploading} onClick={async () => {
          if (!draft.location.name || !draft.location.address || !draft.location.city || !draft.location.country ||
              (draft.capacity !== undefined && (!Number.isInteger(draft.capacity) || draft.capacity < 1 || draft.capacity > 100000))) {
            setMessage("Confirma la ficha y revisa la capacidad referencial."); return;
          }
          try { const saved = { ...draft, id: draft.id || crypto.randomUUID() }; await onSave(saved); setDraft(saved); setEditing(false); setMessage("Recinto guardado."); }
          catch (error) { setMessage(error instanceof Error?error.message:"No se pudo guardar el recinto."); }
        }}>Guardar recinto</button>
      </> : <>
        <LocationSummary location={draft.location} />
        <dl className="geo-details">{[
          ["Tipo", draft.type], ["Capacidad referencial", draft.capacity], ["Referencia", draft.reference],
          ["Accesos y salidas", draft.accesses], ["Servicios", draft.services], ["Logística", draft.notes],
        ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Sin registrar"}</dd></div>)}</dl>
        <button type="button" className="secondary" onClick={() => setEditing(true)}>Editar recinto</button>
      </>}
      {draft.plan && <details>
        <summary>Plano reutilizable · {draft.plan.template} · {draft.plan.elements.filter((item) => item.kind === "sector").length} sectores</summary>
        <svg className="geo-plan" viewBox={"0 0 " + width + " " + height} role="img" aria-label="Geometría del recinto">
          {draft.plan.elements.map((element) =>
            <path key={element.id} d={pathFor(element)} transform={"translate(" + element.x + " " + element.y + ") rotate(" + element.rotation + ")"}
              fill={element.kind === "sector" ? "#ff795f" : "#777f98"} opacity={element.overlay ? .35 : .8} />)}
        </svg>
      </details>}
      {!!draft.photos?.length && <div className="geo-photos">{draft.photos.map((photo) =>
        <figure key={photo}><VenuePhoto photo={photo} />
          {editing && <button type="button" className="text-button" onClick={() => patch({ photos: draft.photos?.filter((item) => item !== photo) })}>Quitar foto</button>}
        </figure>)}</div>}
      <h3>Eventos asociados</h3>
      {associated.length ? <ul>{associated.map((event) => <li key={event.id}><button type="button" className="text-button" onClick={() => onEvent(event.id)}>{event.name}</button></li>)}</ul> : <p>Sin eventos asociados.</p>}
      {message && <p role="status">{message}</p>}
    </section>}
  </>;
}

import { LocationPicker, LocationSummary } from "./LocationPicker";
import { applyVenuePlan, confirmedVenueContext, type VenueRecord } from "../venueLibrary";
import EventIntelligence from "./EventIntelligence";
import { CommercialIdentity, IdentityFields } from "./EventIdentity";
import { eventFieldNames, eventFields, valid } from "../aiContracts";
import { eventFieldValue } from "../eventProposal";
import VenueDesigner from "./VenueDesigner";
import { loadVenue, validateVenue, overlaps } from "../venue";
import type { Commitment, Venue } from "../venue";
import { EventImage, imageKinds, uploadImage, type ImageKind } from "../media";
import { inventoryFor } from "../ledger";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, AudioLines, Check, PenLine } from "lucide-react";
import { Poster, Info } from "../components";
import { money, number } from "../data";
import { readLocal, writeLocal, sectorsFor } from "../demo";
import type { EventData } from "../models";

const steps = [
  "Información general",
  "Fecha y ubicación",
  "Identidad visual",
  "Recinto y aforo",
  "Entradas y condiciones",
  "Vista previa",
];
type CreationMode = "manual" | "intelligence";

const starter: EventData = {
  id: "",
  name: "",
  place: "",
  date: "",
  status: "Borrador",
  sold: 0,
  revenue: 0,
  capacity: 1000,
  theme: "vertice",
  day: "",
  month: "",
  venue: "Arena",
};
export default function Builder({
  source,
  venues = [],
  preview,
  initialStep = 0,
  onSave,
  onBack,
  organizationId,
}: {
  source?: EventData;
  venues?: VenueRecord[];
  preview?: boolean;
  initialStep?: number;
  onSave: (event: EventData, publish?: boolean) => void | Promise<void>;
  organizationId?: string;
  onBack: () => void;
}) {
  const key = "aforo-builder-" + (organizationId ? organizationId+"-" : "") + (source?.id ?? "new");
  const [saved] = useState(() =>
    preview
      ? { event: source ?? starter, step: 5 }
      : readLocal<{ event: EventData; step: number; mode?: CreationMode }>(key, { event: source ?? starter, step: initialStep }),
  );
  const [mode, setMode] = useState<CreationMode | null>(
    () => ("mode" in saved ? saved.mode : undefined) ??
      (source || saved.step || saved.event.name ? "manual" : null),
  );
  const [intelligenceOpened, setIntelligenceOpened] = useState(mode === "intelligence");
  const [event, setEvent] = useState(saved.event);
  const [step, setStep] = useState(initialStep || saved.step);
  const [feedback, setFeedback] = useState("");
  const [locationOpen, showLocationEditor] = useState(!saved.event.location);
  const [uploading, setUploading] = useState(false);
  const commitments: Commitment = source
    ? Object.fromEntries(
        inventoryFor(source).map((sector) => [
          sector.id!,
          { issued: sector.issued, held: sector.held },
        ]),
      )
    : {};
  const linkedVenue = venues.find((item) => item.id === event.venueId);
  const venue = loadVenue(event, sectorsFor(event));
  const { sectors } = venue;
  const capacity = sectors.reduce((sum, sector) => sum + sector.capacity, 0);
  const update = (changes: Partial<EventData>) =>
    setEvent((old) => ({ ...old, ...changes }));
  const identityIssue = eventFieldNames.some((field) => {
    if (field === "name" || field === "description") return false;
    const value = eventFieldValue(event, field);
    return value !== "" && !valid(eventFields[field], value);
  }) ? "Revisa los formatos de identidad comercial." : "";
  const issue = (index: number) =>
    [
      !event.name.trim() || !event.description?.trim()
        ? "Escribe el nombre y la descripción."
        : "",
      !event.date || !event.time || (!event.location && !(source?.id && event.place.trim()))
        ? "Completa la fecha y la hora, y confirma la ubicación."
        : "",
      identityIssue,
      validateVenue(venue, commitments),
      !event.terms?.trim() ||
      sectors.some((s) => !Number.isFinite(s.price) || s.price < 0)
        ? "Indica precios válidos y condiciones de venta."
        : "",
    ][index];
  const awaitingProposal = step === 0 && mode === "intelligence" && (!event.name.trim() || !event.description?.trim());
  const changeStep = (next: number) => {
    if (next > step && awaitingProposal) return;
    const invalid =
      next > step
        ? Array.from({ length: next }, (_, i) => i).find((i) => issue(i))
        : undefined;
    if (invalid !== undefined) {
      setStep(invalid);
      setFeedback(issue(invalid)!);
      return;
    }
    setFeedback("");
    setStep(next);
  };
  const chooseMode = (next: CreationMode) => {
    setMode(next);
    if (next === "intelligence") setIntelligenceOpened(true);
    try {
      writeLocal(key, { event, step, mode: next });
      setFeedback("");
    } catch {
      setFeedback("El borrador sigue disponible en esta sesión. No se pudo guardar en el navegador.");
    }
  };
  const saveProgress = () => {
    try {
      writeLocal(key, { event, step, mode });
      setFeedback("Progreso guardado en este navegador.");
    } catch {
      setFeedback(
        "No se pudo guardar el progreso. Comprueba el espacio disponible.",
      );
    }
  };
  const finish = async (publish: boolean) => {
    const invalid = [0, 1, 2, 3, 4].find((i) => issue(i));
    if (publish && invalid !== undefined) {
      setStep(invalid);
      setFeedback(issue(invalid)!);
      return;
    }
    if (!event.name.trim()) {
      setStep(0);
      setFeedback("Escribe el nombre para crear el borrador.");
      return;
    }
    if (identityIssue) {
      setStep(2);
      setFeedback(identityIssue);
      return;
    }
    if (issue(3)) {
      setStep(3);
      setFeedback(issue(3)!);
      return;
    }
    if (
      publish &&
      !confirm(organizationId ? "¿Confirmas la publicación en el catálogo de AFORO?" : "¿Confirmas la publicación de este evento en el laboratorio?")
    )
      return;
    if (
      overlaps(venue.plan).some((clash) => !clash.intentional) &&
      !confirm(
        "El plano tiene superposiciones incompatibles. ¿Guardar los cambios?",
      )
    )
      return;
    const date = event.date;
    const result: EventData = {
      ...event,
      date,
      id: event.id || crypto.randomUUID(),
      capacity: Math.max(1, capacity),
      sectors,
      venuePlan: venue.plan,
      venue: venue.plan.template,
      sectorCommitments: Object.values(commitments).some(
        (lock) => lock.held + lock.issued > 0,
      )
        ? commitments
        : undefined,
      status: publish ? "En venta" : (source?.status ?? "Borrador"),
      day: date.slice(-2),
      month: date ? new Date(date + "T12:00:00")
        .toLocaleDateString("es-PE", { month: "short" })
        .toUpperCase() : "",
    };
    try {
      await onSave(result,publish);
      localStorage.removeItem(key);
    } catch (error) {
      setFeedback(error instanceof Error?error.message:"No se pudo guardar el evento.");
    }
  };
  return (
    <>
      <button className="back-button" onClick={onBack}>
        <ArrowLeft size={16} /> {source ? "Volver al evento" : "Volver a eventos"}
      </button>
      <div className="page-heading">
        <div>
          <h1>
            {preview
              ? "Vista previa comercial"
              : source
                ? "Editar evento"
                : "Crear evento"}
            <span>.</span>
          </h1>
          <p>
            {source?.name ||
              "Configura un evento por etapas y guarda el progreso cuando lo necesites."}
          </p>
        </div>
        {!preview && (
          <button className="secondary" onClick={saveProgress}>
            Guardar progreso
          </button>
        )}
      </div>
      {!preview && mode && (
        <nav className="builder-steps" aria-label="Etapas">
          {steps.map((title, index) => (
            <button
              key={title}
              aria-current={index === step ? "step" : undefined}
              disabled={index > step && awaitingProposal}
              onClick={() => changeStep(index)}
            >
              <span>{index + 1}</span>
              {title}
            </button>
          ))}
        </nav>
      )}
      {!preview && !mode && (
        <section className="creation-chooser" aria-labelledby="creation-chooser-title">
          <h2 id="creation-chooser-title">¿Cómo quieres empezar?</h2>
          <div className="creation-choices">
            <button type="button" className="creation-choice creation-choice-ai" onClick={() => chooseMode("intelligence")}>
              <AudioLines size={26} aria-hidden="true" />
              <strong>AFORO Intelligence</strong>
              <span>Describe tu idea y explora una propuesta de nombre, identidad y promoción.</span>
              <span className="creation-choice-action">Crear con Intelligence <ArrowUpRight size={17} aria-hidden="true" /></span>
            </button>
            <button type="button" className="creation-choice" onClick={() => chooseMode("manual")}>
              <PenLine size={25} aria-hidden="true" />
              <strong>Creación manual</strong>
              <span>Define la información y la identidad de tu evento desde el primer paso.</span>
              <span className="creation-choice-action">Crear manualmente <ArrowUpRight size={17} aria-hidden="true" /></span>
            </button>
          </div>
          {feedback && <p role="status">{feedback}</p>}
        </section>
      )}
      {(preview || mode) && <section className={step === 0 && mode === "intelligence" ? "beta-panel creation-ai-step" : "beta-panel"}>
        {!preview && step === 0 && <div className="creation-mode" role="group" aria-label="Modalidad de creación">
          <button type="button" aria-pressed={mode === "manual"} onClick={() => chooseMode("manual")}><PenLine size={15} aria-hidden="true" /> Manual</button>
          <button type="button" aria-pressed={mode === "intelligence"} onClick={() => chooseMode("intelligence")}><AudioLines size={15} aria-hidden="true" /> Intelligence</button>
        </div>}
        {!preview && (step !== 0 || mode === "manual") && <h2>{steps[step]}</h2>}
        {step === 0 && mode === "manual" && (
          <div className="beta-fields">
            <label>
              Nombre
              <input
                value={event.name}
                maxLength={120}
                onChange={(e) => update({ name: e.target.value })}
                required
              />
            </label>
            <label>
              Descripción
              <textarea
                rows={4}
                value={event.description ?? ""}
                onChange={(e) => update({ description: e.target.value })}
                required
              />
            </label>
          </div>
        )}
        {step === 1 && (
          <div className="beta-fields beta-two">
            <label>
              Fecha
              <input
                type="date"
                value={event.date}
                onInput={(e) => update({ date: e.currentTarget.value })}
              />
            </label>
            <label>
              Hora local
              <input
                type="time"
                value={event.time ?? ""}
                onInput={(e) => update({ time: e.currentTarget.value })}
              />
            </label>
          </div>
        )}
        {step === 1 && <section className="geo-builder">
          <h3>Ubicación del evento</h3>
          {!!venues.length && <label>Usar un recinto de la biblioteca
            <select value={event.venueId ?? ""} onChange={(e) => {
              const chosen = venues.find((item) => item.id === e.target.value);
              if (!chosen) return;
              if (!confirm("¿Confirmar " + chosen.location.name + " como recinto de este evento?")) return;
              update({ venueId: chosen.id, location: { ...chosen.location }, place: chosen.location.name });
              showLocationEditor(false);
            }}>
              <option value="" disabled>Seleccionar recinto</option>
              {venues.map((item) => <option key={item.id} value={item.id}>{item.location.name} · {item.location.city}</option>)}
            </select>
          </label>}
          {event.location && <LocationSummary location={event.location} />}
          {linkedVenue?.plan && <button className="secondary" type="button" onClick={() => {
            if (Object.values(commitments).some((item) => item.held || item.issued)) {
              setFeedback("El recinto tiene inventario comprometido."); return;
            }
            const next = applyVenuePlan(event, linkedVenue.plan!);
            if (!next) { setFeedback("El plano no es compatible o existen compromisos de inventario."); return; }
            if (!confirm("¿Reemplazar el plano del evento? Cada sector empieza con capacidad 1 y precio 0.")) return;
            update({ venuePlan: next.plan, venue: next.plan.template, sectors: next.sectors,
              capacity: next.sectors.length, sectorCommitments: undefined });
            setFeedback("Geometría copiada. Revisa capacidades y precios en Recinto y aforo.");
          }}>Usar plano guardado</button>}
          {!locationOpen && <button className="secondary" type="button" onClick={() => showLocationEditor(true)}>Editar ubicación del evento</button>}
          {locationOpen && <LocationPicker
            initial={event.location ?? { source: "manual", name: event.place, address: "", city: "", country: "" }}
            onConfirm={(location) => {
              update({ location, place: location.name, venueId: undefined });
              showLocationEditor(false);
              setFeedback("Ubicación confirmada. Guarda el progreso para conservarla.");
            }} />}
        </section>}
        {intelligenceOpened && <div hidden={step !== 0 || mode !== "intelligence"}><EventIntelligence event={event} onApply={(next) => {
          setEvent(next);
          try {
            writeLocal(key, { event: next, step, mode });
            setFeedback("Propuesta guardada en el borrador local.");
          } catch {
            setFeedback("Propuesta aplicada. El navegador no pudo guardar el borrador.");
          }
        }} /></div>}
        {step === 2 && <IdentityFields event={event} onChange={update} resources={
          <div className="media-editor">
            {(Object.keys(imageKinds) as ImageKind[]).map((kind) => (
              <section key={kind}>
                <EventImage event={event} kind={kind} />
                <label>
                  {imageKinds[kind]}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      e.target.value = "";
                      setUploading(true);
                      try {
                        const key = await uploadImage(file,organizationId);
                        setEvent((old) => ({
                          ...old,
                          images: { ...old.images, [kind]: key },
                        }));
                        setFeedback(
                          "Imagen cargada. Guarda el progreso para conservarla.",
                        );
                      } catch (error) {
                        setFeedback(
                          error instanceof Error
                            ? error.message
                            : "No se pudo cargar la imagen.",
                        );
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                </label>
                {event.images?.[kind] && (
                  <button
                    className="text-button"
                    onClick={() =>
                      update({ images: { ...event.images, [kind]: undefined } })
                    }
                  >
                    Quitar imagen cargada
                  </button>
                )}
              </section>
            ))}
          </div>
        } />}
        {step === 3 && (
          <VenueDesigner
            editable
            event={event}
            locks={commitments}
            locationContext={confirmedVenueContext(event, linkedVenue)}
            onChange={(next: Venue) =>
              update({
                venuePlan: next.plan,
                venue: next.plan.template,
                sectors: next.sectors,
              })
            }
            onPersist={(next) => {
              try {
                writeLocal(key, {
                  event: {
                    ...event,
                    venuePlan: next.plan,
                    venue: next.plan.template,
                    sectors: next.sectors,
                  },
                  step: 3,
                  mode,
                });
                setFeedback(
                  "Plano guardado localmente. Guarda el evento para aplicar los cambios.",
                );
              } catch {
                setFeedback("No se pudo guardar el plano.");
              }
            }}
          />
        )}
        {step === 4 && (
          <div className="beta-fields">
            {sectors.map((item, i) => (
              <label key={i}>
                {item.name} · {number(item.capacity)} entradas
                <input
                  type="number"
                  min="0"
                  step=".01"
                  value={item.price}
                  onChange={(e) =>
                    update({
                      sectors: sectors.map((s, j) =>
                        j === i ? { ...s, price: Number(e.target.value) } : s,
                      ),
                    })
                  }
                />
              </label>
            ))}
            <label>
              Condiciones de venta
              <textarea
                rows={3}
                value={event.terms ?? ""}
                onChange={(e) => update({ terms: e.target.value })}
              />
            </label>
          </div>
        )}
        {step === 5 && (
          <>
            <CommercialIdentity event={event} />
            <div className="beta-preview">
              <div className="beta-poster">
                <Poster event={event} />
              </div>
              <div>
                <h2>{event.name}</h2>
                {event.date && <Info event={event} />}
                <p>{event.time && "Hora local: " + event.time}</p>
                <p>{event.description}</p>
                <ul>
                  {sectors.map((item, i) => (
                    <li key={i}>
                      {item.name} · {money(item.price)}
                    </li>
                  ))}
                </ul>
                <p>{event.terms}</p>
              </div>
            </div>
            {event.location && <LocationSummary location={event.location} />}
            <VenueDesigner event={{ ...event, sectors, capacity }} />
          </>
        )}
        {feedback && (
          <p className="beta-feedback" role="status">
            {feedback}
          </p>
        )}
        {!preview && (
          <div className="beta-actions builder-footer">
            {step > 0 && (
              <button
                className="secondary"
                onClick={() => changeStep(step - 1)}
              >
                Anterior
              </button>
            )}
            <button className="secondary" disabled={awaitingProposal} onClick={() => finish(false)}>
              Guardar evento
            </button>
            {step < 5 ? (
              <button className="primary" disabled={awaitingProposal} onClick={() => changeStep(step + 1)}>
                Continuar
              </button>
            ) : (
              <button className="primary" onClick={() => finish(true)}>
                <Check size={16} /> {organizationId ? "Publicar en AFORO" : "Publicar demo"}
              </button>
            )}
          </div>
        )}
      </section>}
    </>
  );
}

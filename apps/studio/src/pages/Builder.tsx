import { CreationArtwork, useArtPointer } from "../components/CreationArtwork";
import { enterEditor, useScene } from "../lib/motion";
import { StudioIcon } from "../components/StudioIcon";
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
import { useIntelligence } from "../intelligence";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft, ArrowRight, CalendarDays, Palette, MapPin, Ticket, Settings, Eye,
  ArrowUpRight,
  Check,
  CheckCircle2,
  PenLine,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import { Poster, Info } from "../components";
import { money, number } from "../data";
import { readLocal, writeLocal, sectorsFor } from "../demo";
import type { EventData } from "../models";

export const BUILDER_STEPS = [
  "Información general",
  "Fecha, horario y ubicación",
  "Identidad visual y contenido",
  "Recinto y distribución",
  "Sectores, entradas y precios",
  "Configuración comercial",
  "Vista previa",
  "Revisión y publicación",
] as const;

const stepIcons=[PenLine,CalendarDays,Palette,MapPin,Ticket,Settings,Eye,CheckCircle2];
type CreationMode = "manual" | "intelligence";

interface DraftSnapshot {
  event: EventData;
  step: number;
  mode?: CreationMode;
  savedAt?: string;
}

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
  accountEmail,
}: {
  accountEmail?:string;
  source?: EventData;
  venues?: VenueRecord[];
  preview?: boolean;
  initialStep?: number;
  onSave: (event: EventData, publish?: boolean) => void | Promise<void>;
  organizationId?: string;
  onBack: () => void;
}) {
  const ai = useIntelligence();
  const key = "aforo-builder-" + (organizationId ? organizationId + "-" + encodeURIComponent(accountEmail?.toLowerCase() ?? "") + "-" : "") + (source?.id ?? "new");
  const [saved] = useState<DraftSnapshot>(() => {
    if (preview) return { event: source ?? starter, step: 6 };
    const loaded = readLocal<DraftSnapshot>(key, { event: source ?? starter, step: initialStep });
    const clampedStep = Math.min(BUILDER_STEPS.length - 1, Math.max(0, loaded.step ?? initialStep));
    return { ...loaded, step: clampedStep };
  });

  const [recoveredDraft, setRecoveredDraft] = useState<boolean>(
    () => !preview && !source && Boolean(saved.savedAt || saved.event.name),
  );
  const [mode, setMode] = useState<CreationMode | null>(
    () => saved.mode ?? (source || saved.step || saved.event.name ? "manual" : null),
  );
  const [intelligenceOpened, setIntelligenceOpened] = useState(mode === "intelligence");
  const [event, setEvent] = useState<EventData>(saved.event);
  const [step, setStep] = useState<number>(preview ? 6 : initialStep || saved.step);
  const editor = useScene<HTMLElement>(step);
  const assistedPointer=useArtPointer();
  const manualPointer=useArtPointer();
  const [feedback, setFeedback] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState<string>(saved.savedAt ?? "");
  const [locationOpen, showLocationEditor] = useState(!saved.event.location);
  const [saving,setSaving] = useState(false);
  const [dirty,setDirty] = useState(false);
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

  // Autoguardado discreto de borrador cuando hay contenido editado
  useEffect(() => {
    if (preview || !mode || saving) return;
    if (!event.name.trim() && !event.description?.trim() && !event.date && step === 0) return;
    setDirty(true);
    const timer = window.setTimeout(() => {
      try {
        const savedAt = new Date().toISOString();
        writeLocal(key, { event, step, mode, savedAt });
        setLastSavedAt(savedAt); setDirty(false);
      } catch {
        setFeedback("No se guardó el borrador. Revisa el almacenamiento del navegador.");
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [event, step, mode, key, preview, saving]);

  const identityIssue = eventFieldNames.some((field) => {
    if (field === "name" || field === "description") return false;
    const value = eventFieldValue(event, field);
    return value !== "" && !valid(eventFields[field], value);
  })
    ? "Revisa los formatos de identidad comercial."
    : "";

  const issue = (index: number): string =>
    [
      !event.name.trim() || !event.description?.trim()
        ? "Escribe el nombre y la descripción del evento."
        : "",
      !event.date || !event.time || (!event.location && !(source?.id && event.place.trim()))
        ? "Completa la fecha, la hora local y confirma la ubicación."
        : "",
      identityIssue,
      validateVenue(venue, commitments),
      sectors.some((s) => !Number.isFinite(s.price) || s.price < 0 || !Number.isFinite(s.capacity) || s.capacity < 1)
        ? "Define precios válidos y capacidades mayores a 0 para todos los sectores."
        : "",
      !event.terms?.trim()
        ? "Indica las condiciones comerciales y políticas de venta."
        : "",
      "",
      "",
    ][index] ?? "";

  const validationErrors = [0, 1, 2, 3, 4, 5]
    .map((idx) => ({ stepIndex: idx, label: BUILDER_STEPS[idx], message: issue(idx) }))
    .filter((entry) => Boolean(entry.message));

  const completedCoreSteps = [0, 1, 2, 3, 4, 5].filter((idx) => !issue(idx)).length;
  const progressPct = Math.round((completedCoreSteps / 6) * 100);

  const awaitingProposal =
    step === 0 && mode === "intelligence" && (!event.name.trim() || !event.description?.trim());

  const changeStep = (next: number) => {
    const bounded = Math.min(BUILDER_STEPS.length - 1, Math.max(0, next));
    if (bounded > step && awaitingProposal) return;
    if (bounded > step && bounded < 7) {
      const invalid = Array.from({ length: bounded }, (_, i) => i).find((i) => issue(i));
      if (invalid !== undefined) {
        setStep(invalid);
        setFeedback(issue(invalid));
        return;
      }
    }
    setFeedback("");
    setStep(bounded);
  };

  const chooseMode = (next: CreationMode) => {
    setMode(next);
    if (next === "intelligence") setIntelligenceOpened(true);
    try {
      const savedAt = new Date().toISOString();
      writeLocal(key, { event, step, mode: next, savedAt });
      setLastSavedAt(savedAt); setDirty(false);
      setFeedback("");
    } catch {
      setFeedback("El borrador sigue disponible en esta sesión. No se pudo guardar en el navegador.");
    }
  };

  const saveProgress = () => {
    try {
      const savedAt = new Date().toISOString();
      writeLocal(key, { event, step, mode: mode ?? "manual", savedAt });
      setLastSavedAt(savedAt); setDirty(false);
      setFeedback("Borrador guardado en este navegador.");
    } catch {
      setFeedback("No se pudo guardar el progreso. Comprueba el espacio disponible.");
    }
  };

  const discardDraft = () => {
    localStorage.removeItem(key);
    setEvent(source ?? starter);
    setStep(0);
    setDirty(false);
    setMode(source ? "manual" : null);
    setRecoveredDraft(false);
    setLastSavedAt("");
    setFeedback("Borrador descartado.");
  };

  const finish = async (publish: boolean) => {
    if (publish && validationErrors.length > 0) {
      const first = validationErrors[0]!;
      setStep(first.stepIndex);
      setFeedback(first.message);
      return;
    }
    if (!event.name.trim()) {
      setStep(0);
      setFeedback("Escribe el nombre para guardar el borrador.");
      return;
    }
    if (identityIssue) {
      setStep(2);
      setFeedback(identityIssue);
      return;
    }
    if (issue(3)) {
      setStep(3);
      setFeedback(issue(3));
      return;
    }
    if (
      publish &&
      !confirm(
        organizationId
          ? "¿Confirmas la publicación en el catálogo de AFORO?"
          : "¿Confirmas la publicación de este evento en el laboratorio?",
      )
    )
      return;
    if (
      overlaps(venue.plan).some((clash) => !clash.intentional) &&
      !confirm("El plano tiene superposiciones incompatibles. ¿Guardar los cambios?")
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
      sectorCommitments: Object.values(commitments).some((lock) => lock.held + lock.issued > 0)
        ? commitments
        : undefined,
      status: publish ? "En venta" : source?.status ?? "Borrador",
      day: date.slice(-2),
      month: date
        ? new Date(date + "T12:00:00")
            .toLocaleDateString("es-PE", { month: "short" })
            .toUpperCase()
        : "",
    };
    try {
      setSaving(true);
      await onSave(result, publish);
      localStorage.removeItem(key);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "No se pudo guardar el evento.");
    } finally { setSaving(false); }
  };

  const aiReady = ai.mode === "generative" || ai.mode === "test";
  const aiStatusLabel =
    ai.mode === "generative"
      ? "Disponible · Gemini"
      : ai.mode === "test"
        ? "Disponible · Pruebas"
        : ai.mode === "checking"
          ? "Comprobando disponibilidad…"
          : ai.mode === "not_configured"
            ? "Sin proveedor configurado"
            : "Temporalmente no disponible";

  return (
    <div className="studio-view-stage">
      <button type="button" className="back-button" onClick={onBack}>
        <ArrowLeft size={16} strokeWidth={1.85} aria-hidden="true" />{" "}
        {source ? "Volver al evento" : "Volver a eventos"}
      </button>

      <div className="page-heading">
        <div>
          <div className="eyebrow">{preview ? "VISTA COMERCIAL" : "CREACIÓN GUIADA · 8 ETAPAS"}</div>
          <h1>
            {preview ? "Vista previa comercial" : source ? "Editar evento" : "Crear evento"}
            <span>.</span>
          </h1>
          <p>
            {source?.name ||
              "Define tu evento por etapas con guardado automático, validación contextual y vista previa comercial."}
          </p>
        </div>
        {!preview && mode && (
          <div className="s2-events-toolbar-actions">
            {dirty ? <span role="status" className="studio-sync-pill">Cambios pendientes</span> : lastSavedAt && (
              <span className="studio-sync-pill" role="status">
                Guardado {new Date(lastSavedAt).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
            <button type="button" className="secondary" onClick={saveProgress}>
              <Save size={15} strokeWidth={1.85} aria-hidden="true" />
              Guardar en este equipo
            </button>
          </div>
        )}
      </div>

      {recoveredDraft && !preview && (
        <div className="s2-draft-banner" role="status">
          <span>
            Recuperamos un borrador guardado localmente
            {event.name ? ` para «${event.name}»` : ""}. Puedes continuar donde lo dejaste o empezar de cero.
          </span>
          <button type="button" className="secondary" onClick={discardDraft}>
            <RotateCcw size={14} strokeWidth={1.85} aria-hidden="true" />
            Descartar borrador
          </button>
        </div>
      )}

      {!preview && !mode && (
        <section className="creation-chooser" aria-labelledby="creation-chooser-title">
          <div className="creation-chooser-head">
            <div>
              <h2 id="creation-chooser-title">¿Cómo quieres empezar?</h2>
              <p className="creation-chooser-sub">
                Empieza con una idea o diseña cada detalle. Puedes cambiar de modo sin perder tu trabajo.
              </p>
            </div>
          </div>
          <div className="creation-choices">
            <button
              type="button"
              className="creation-choice creation-choice-ai" {...assistedPointer}
              onClick={e => enterEditor(e.currentTarget,()=>chooseMode("intelligence"))}
            >
              <div className="creation-choice-top">
                <span className="creation-choice-icon" aria-hidden="true">
                  <Sparkles size={20} strokeWidth={1.85} />
                </span>
                <span className={`creation-choice-badge${aiReady ? " is-ready" : ""}`}>
                  {aiStatusLabel}
                </span>
              </div>
              <CreationArtwork assisted/>
              <strong>AFORO Intelligence</strong>
              <span>
                Describe el concepto y explora una dirección creativa asistida para nombre, identidad visual y tono comercial.
                {!aiReady && ai.mode !== "checking"
                  ? " La generación está inactiva. Puedes explorar el asistente."
                  : ""}
              </span>
              <span className="creation-choice-action">
                Crear con Intelligence{" "}
                <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className="creation-choice" {...manualPointer}
              onClick={e => enterEditor(e.currentTarget,()=>chooseMode("manual"))}
            >
              <div className="creation-choice-top">
                <span className="creation-choice-icon" aria-hidden="true">
                  <PenLine size={20} strokeWidth={1.85} />
                </span>
                <span className="creation-choice-badge is-manual">Control total</span>
              </div>
              <CreationArtwork/>
              <strong>Creación manual</strong>
              <span>
                Configura paso a paso la ficha general, fecha, recinto, distribución de sectores, precios y condiciones comerciales.
              </span>
              <span className="creation-choice-action">
                Crear manualmente <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" />
              </span>
            </button>
          </div>
          {feedback && <p role="status">{feedback}</p>}
        </section>
      )}

      {!preview && mode && (
        <>
          <div className="s2-builder-progress" role="region" aria-label="Progreso de creación">
            <div className="s2-builder-progress-head">
              <span>
                Etapa <strong>{step + 1}</strong> de {BUILDER_STEPS.length}:{" "}
                <strong>{BUILDER_STEPS[step]}</strong>
              </span>
              <span>
                <strong>{completedCoreSteps}/6</strong> etapas obligatorias completas ({progressPct} %)
              </span>
            </div>
            <div className="s2-builder-progress-track" aria-hidden="true">
              <div className="s2-builder-progress-fill" style={{ transform: "scaleX("+progressPct/100+")" }} />
            </div>
          </div>

          <nav className="builder-steps s2-stepper" aria-label="Etapas del asistente">
            {BUILDER_STEPS.map((title, index) => {
              const isCore = index < 6;
              const isDone = isCore && !issue(index);
              return (
                <button
                  type="button"
                  key={title}
                  aria-current={index === step ? "step" : undefined}
                  className={isDone ? "is-complete" : ""}
                  disabled={index > step && awaitingProposal}
                  onClick={() => changeStep(index)}
                  title={`${index + 1}. ${title}`}
                >
                  <span className="s2-step-num" aria-hidden="true">
                    {isDone && index !== step ? <Check size={12} strokeWidth={2.5} /> : index + 1}
                  </span>
                  <span className="s2-step-label">{title}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {(preview || mode) && (
        <div className={!preview && [0,1,4,5].includes(step) ? "creative-workspace" : ""}>
        <section ref={editor} data-step={step} className={step === 0 && mode === "intelligence" ? "beta-panel creation-ai-step" : "beta-panel"}>
          {!preview && step === 0 && (
            <div className="creation-mode" role="group" aria-label="Modalidad de creación">
              <button
                type="button"
                aria-pressed={mode === "manual"}
                onClick={() => chooseMode("manual")}
              >
                <PenLine size={15} strokeWidth={1.85} aria-hidden="true" /> Manual
              </button>
              <button
                type="button"
                aria-pressed={mode === "intelligence"}
                onClick={() => chooseMode("intelligence")}
              >
                <Sparkles size={15} strokeWidth={1.85} aria-hidden="true" /> Intelligence
              </button>
            </div>
          )}

          {!preview && (step !== 0 || mode === "manual") && <h2><StudioIcon icon={stepIcons[step]} tone="coral"/> {BUILDER_STEPS[step]}</h2>}

          {/* Etapa 1: Información general */}
          {step === 0 && mode === "manual" && (
            <div className="beta-fields">
              <label>
                Nombre del evento
                <input
                  value={event.name}
                  maxLength={120}
                  placeholder="Ej. Festival Andino de Música Alternativa"
                  onChange={(e) => update({ name: e.target.value })}
                  required
                />
              </label>
              <label>
                Género o categoría
                <input
                  value={event.category ?? ""}
                  maxLength={80}
                  placeholder="Ej. Rock / Indie, Electrónica, Folclore, Cumbia"
                  onChange={(e) => update({ category: e.target.value })}
                />
              </label>
              <label>
                Descripción comercial
                <textarea
                  rows={4}
                  value={event.description ?? ""}
                  placeholder="Resume la propuesta artística, experiencia y datos relevantes para los asistentes."
                  onChange={(e) => update({ description: e.target.value })}
                  required
                />
              </label>
            </div>
          )}

          {intelligenceOpened && (
            <div hidden={step !== 0 || mode !== "intelligence"}>
              <EventIntelligence
                event={event}
                onApply={(next) => {
                  setEvent(next);
                  try {
                    const savedAt = new Date().toISOString();
                    writeLocal(key, { event: next, step, mode, savedAt });
                    setLastSavedAt(savedAt); setDirty(false);
                    setFeedback("Propuesta guardada en el borrador local.");
                  } catch {
                    setFeedback("Propuesta aplicada. El navegador no pudo guardar el borrador.");
                  }
                }}
              />
            </div>
          )}

          {/* Etapa 2: Fecha, horario y ubicación */}
          {step === 1 && (
            <>
              <div className="beta-fields beta-two">
                <label>
                  Fecha del evento
                  <input
                    type="date"
                    value={event.date}
                    onInput={(e) => update({ date: e.currentTarget.value })}
                  />
                </label>
                <label>
                  Hora local (PET)
                  <input
                    type="time"
                    value={event.time ?? ""}
                    onInput={(e) => update({ time: e.currentTarget.value })}
                  />
                </label>
              </div>
              <section className="geo-builder">
                <h3>Ubicación del evento</h3>
                {!!venues.length && (
                  <label>
                    Usar un recinto de la biblioteca
                    <select
                      value={event.venueId ?? ""}
                      onChange={(e) => {
                        const chosen = venues.find((item) => item.id === e.target.value);
                        if (!chosen) return;
                        if (!confirm("¿Confirmar " + chosen.location.name + " como recinto de este evento?"))
                          return;
                        update({
                          venueId: chosen.id,
                          location: { ...chosen.location },
                          place: chosen.location.name,
                        });
                        showLocationEditor(false);
                      }}
                    >
                      <option value="" disabled>
                        Seleccionar recinto
                      </option>
                      {venues.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.location.name} · {item.location.city}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {event.location && <LocationSummary location={event.location} />}
                {linkedVenue?.plan && (
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => {
                      if (Object.values(commitments).some((item) => item.held || item.issued)) {
                        setFeedback("El recinto tiene inventario comprometido.");
                        return;
                      }
                      const next = applyVenuePlan(event, linkedVenue.plan!);
                      if (!next) {
                        setFeedback("El plano no es compatible o existen compromisos de inventario.");
                        return;
                      }
                      if (!confirm("¿Reemplazar el plano del evento? Cada sector empieza con capacidad 1 y precio 0."))
                        return;
                      update({
                        venuePlan: next.plan,
                        venue: next.plan.template,
                        sectors: next.sectors,
                        capacity: next.sectors.length,
                        sectorCommitments: undefined,
                      });
                      setFeedback("Geometría copiada. Revisa capacidades y precios en la etapa de sectores.");
                    }}
                  >
                    Usar plano guardado
                  </button>
                )}
                {!locationOpen && (
                  <button className="secondary" type="button" onClick={() => showLocationEditor(true)}>
                    Editar ubicación del evento
                  </button>
                )}
                {locationOpen && (
                  <LocationPicker
                    initial={event.location ?? { source: "manual", name: event.place, address: "", city: "", country: "" }}
                    onConfirm={(location) => {
                      update({ location, place: location.name, venueId: undefined });
                      showLocationEditor(false);
                      setFeedback("Ubicación confirmada.");
                    }}
                  />
                )}
              </section>
            </>
          )}

          {/* Etapa 3: Identidad visual y contenido */}
          {step === 2 && (
            <IdentityFields
              event={event}
              onChange={update}
              resources={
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
                              const uploadedKey = await uploadImage(file, organizationId);
                              setEvent((old) => ({
                                ...old,
                                images: { ...old.images, [kind]: uploadedKey },
                              }));
                              setFeedback("Imagen cargada correctamente.");
                            } catch (error) {
                              setFeedback(
                                error instanceof Error ? error.message : "No se pudo cargar la imagen.",
                              );
                            } finally {
                              setUploading(false);
                            }
                          }}
                        />
                      </label>
                      {event.images?.[kind] && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => update({ images: { ...event.images, [kind]: undefined } })}
                        >
                          Quitar imagen cargada
                        </button>
                      )}
                    </section>
                  ))}
                </div>
              }
            />
          )}

          {/* Etapa 4: Recinto y distribución */}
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
                  const savedAt = new Date().toISOString();
                  writeLocal(key, {
                    event: {
                      ...event,
                      venuePlan: next.plan,
                      venue: next.plan.template,
                      sectors: next.sectors,
                    },
                    step: 3,
                    mode: mode ?? "manual",
                    savedAt,
                  });
                  setLastSavedAt(savedAt); setDirty(false);
                  setFeedback("Plano guardado en el borrador local.");
                } catch {
                  setFeedback("No se pudo guardar el plano.");
                }
              }}
            />
          )}

          {/* Etapa 5: Sectores, entradas, precios y capacidad */}
          {step === 4 && (
            <div className="beta-fields">
              <p className="muted" style={{ margin: "0 0 8px", fontSize: 13 }}>
                Aforo total configurado: <strong>{number(capacity)}</strong> plazas distribuidas en{" "}
                <strong>{sectors.length}</strong> sectores.
              </p>
              {sectors.map((item, i) => (
                <div key={item.id ?? i} className="beta-two" style={{ alignItems: "end" }}>
                  <label>
                    {item.name} · Precio (PEN)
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
                  <label>
                    Capacidad ({item.name})
                    <input
                      type="number"
                      min={Math.max(1, (commitments[item.id ?? ""]?.held ?? 0) + (commitments[item.id ?? ""]?.issued ?? 0))}
                      step="1"
                      value={item.capacity}
                      onChange={(e) =>
                        update({
                          sectors: sectors.map((s, j) =>
                            j === i ? { ...s, capacity: Math.max(1, Math.floor(Number(e.target.value) || 0)) } : s,
                          ),
                        })
                      }
                    />
                  </label>
                </div>
              ))}
            </div>
          )}

          {/* Etapa 6: Configuración comercial */}
          {step === 5 && (
            <div className="beta-fields">
              <label>
                Condiciones de venta y políticas de acceso
                <textarea
                  rows={4}
                  placeholder="Ej. Límite máximo de 4 entradas por comprador. Ingreso con código QR firmado Ed25519 y documento de identidad."
                  value={event.terms ?? ""}
                  onChange={(e) => update({ terms: e.target.value })}
                  required
                />
              </label>
              <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                AFORO aplica bloqueo temporal (Hold) de 600 s y cuota máxima de 4 entradas por compra en API Core.
              </p>
            </div>
          )}

          {/* Etapa 7: Vista previa comercial responsive */}
          {step === 6 && (
            <>
              <CommercialIdentity event={event} />
              <div className="beta-preview">
                <div className="beta-poster">
                  <Poster event={event} />
                </div>
                <div>
                  <h2>{event.name || "Evento sin título"}</h2>
                  {event.date && <Info event={event} />}
                  <p>{event.time && "Hora local: " + event.time}</p>
                  <p>{event.description}</p>
                  <ul>
                    {sectors.map((item, i) => (
                      <li key={i}>
                        {item.name} · {money(item.price)} ({number(item.capacity)} plazas)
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

          {/* Etapa 8: Revisión y publicación */}
          {step === 7 && (
            <div>
              <div className="s2-review-grid">
                <div className="s2-review-card">
                  <h3>
                    1. Información general
                    <button type="button" className="text-button" onClick={() => setStep(0)}>
                      Editar
                    </button>
                  </h3>
                  <p><strong>{event.name || "Sin nombre"}</strong></p>
                  <p className="muted">{event.category || "Sin categoría"} · {(event.description ?? "").slice(0, 90) || "Sin descripción"}</p>
                </div>
                <div className="s2-review-card">
                  <h3>
                    2. Fecha y ubicación
                    <button type="button" className="text-button" onClick={() => setStep(1)}>
                      Editar
                    </button>
                  </h3>
                  <p>{event.date || "Sin fecha"} {event.time ? `· ${event.time}` : ""}</p>
                  <p className="muted">{event.location?.name || event.place || "Ubicación pendiente"}</p>
                </div>
                <div className="s2-review-card">
                  <h3>
                    4–5. Recinto y sectores
                    <button type="button" className="text-button" onClick={() => setStep(4)}>
                      Editar
                    </button>
                  </h3>
                  <p>{sectors.length} sectores · {number(capacity)} plazas totales</p>
                  <p className="muted">
                    Desde {money(Math.min(...sectors.map((s) => s.price)))} hasta {money(Math.max(...sectors.map((s) => s.price)))}
                  </p>
                </div>
                <div className="s2-review-card">
                  <h3>
                    6. Configuración comercial
                    <button type="button" className="text-button" onClick={() => setStep(5)}>
                      Editar
                    </button>
                  </h3>
                  <p>{event.terms ? "Condiciones configuradas" : "Condiciones pendientes"}</p>
                  <p className="muted">{(event.terms ?? "").slice(0, 90) || "Agrega las condiciones antes de publicar."}</p>
                </div>
              </div>

              {validationErrors.length > 0 ? (
                <div className="s2-error-summary" role="alert">
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <AlertTriangle size={17} strokeWidth={1.85} aria-hidden="true" />
                    <strong>Corrige {validationErrors.length} punto(s) antes de publicar:</strong>
                  </div>
                  <ul>
                    {validationErrors.map((err) => (
                      <li key={err.stepIndex}>
                        <button type="button" onClick={() => setStep(err.stepIndex)}>
                          Etapa {err.stepIndex + 1} ({err.label}): {err.message}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="s2-draft-banner" role="status" style={{ marginTop: 14, background: "rgba(74, 222, 128, 0.1)", borderColor: "rgba(74, 222, 128, 0.3)", color: "#dcfce7" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
                    Todas las validaciones obligatorias están completas. El evento está listo para publicarse.
                  </span>
                </div>
              )}
            </div>
          )}

          {feedback && (
            <p className="beta-feedback" role="status">
              {feedback}
            </p>
          )}

          {!preview && (
            <div className="beta-actions builder-footer">
              {step > 0 && (
                <button type="button" className="secondary" onClick={() => changeStep(step - 1)}>
                  <StudioIcon icon={ArrowLeft} size="sm"/> Anterior
                </button>
              )}
              <button
                type="button"
                className="secondary"
                disabled={saving || awaitingProposal}
                onClick={() => void finish(false)}
              >
                {saving ? "Guardando…" : "Guardar borrador"}
              </button>
              {step < BUILDER_STEPS.length - 1 ? (
                <button
                  type="button"
                  className="primary"
                  disabled={awaitingProposal}
                  onClick={() => changeStep(step + 1)}
                >
                  Continuar <StudioIcon icon={ArrowRight} size="sm"/>
                </button>
              ) : (
                <button
                  type="button"
                  className="primary"
                  disabled={saving || validationErrors.length > 0}
                  onClick={() => void finish(true)}
                >
                  <Check size={16} strokeWidth={2} aria-hidden="true" />{" "}
                  {organizationId ? "Publicar en AFORO" : "Publicar demo"}
                </button>
              )}
            </div>
          )}
        </section>
        {!preview && [0,1,4,5].includes(step) && <aside className="creative-proof" aria-label="Resumen del borrador">
          <div className="proof-cover"><EventImage event={event} kind="cover" eager/></div>
          <small>VISTA EN VIVO · BORRADOR</small>
          <h3>{event.name || "Tu próximo evento"}</h3>
          <p><StudioIcon icon={CalendarDays} size="sm"/> {event.date || "Fecha por definir"} {event.time}</p>
          <p><StudioIcon icon={MapPin} size="sm"/> {event.location?.name || event.place || "Ubicación por definir"}</p>
          <p><StudioIcon icon={Ticket} size="sm"/> {number(capacity)} plazas · {sectors.length} sectores</p>
          {issue(step) ? <p className="proof-warning">{issue(step)}</p> : <p><StudioIcon icon={CheckCircle2} tone="success"/> Etapa completa</p>}
        </aside>}
        </div>
      )}
    </div>
  );
}

import { ArrowRight, Check, RotateCcw, Sparkles, Undo2 } from "lucide-react";
import { FieldInput, fieldLabels } from "./EventProposalFields";
import { CommercialIdentity } from "./EventIdentity";
import { useState } from "react";
import { AforoBrandMark } from "../components/AforoBrand";
import { eventFields, eventFieldNames, valid } from "../aiContracts";
import {
  acceptEventProposal,
  applyReviewedProposal,
  eventFieldValue,
  parseEventProposal,
  proposalGroups,
  type EventField,
  type EventProposal,
} from "../eventProposal";
import { IntelligenceStatus, useIntelligence } from "../intelligence";
import type { EventData } from "../models";
import {
  ARTISTIC_FAMILIES,
  DEFAULT_PHOTO_ADJUSTMENT,
  resolveArtisticFamily,
  type ArtisticFamilyId,
  type PhotoAdjustment,
} from "../lib/artistic-identity";

const briefLabels = {
  category: "Género o categoría",
  location: "Ubicación",
  audience: "Público objetivo",
  style: "Estilo visual",
  preferences: "Preferencias adicionales",
};
const maxima = { category: 100, location: 160, audience: 250, style: 250, preferences: 1000 };

type InspectorTab = "identity" | "visual" | "commercial" | "history";
type CompareMode = "generated" | "edited" | "draft";

export default function EventIntelligence({
  event,
  onApply,
}: {
  event: EventData;
  onApply: (event: EventData) => void;
}) {
  const ai = useIntelligence();
  const [brief, setBrief] = useState({
    concept: "",
    category: "",
    location: event.place,
    audience: "",
    style: "",
    preferences: "",
  });
  const [capacity, setCapacity] = useState("");
  const [proposal, setProposal] = useState<EventProposal>({});
  const [generatedSnapshot, setGeneratedSnapshot] = useState<EventProposal>({});
  const [selected, setSelected] = useState<EventField[]>([]);
  const [revisions, setRevisions] = useState<{ proposal: EventProposal; label: string }[]>([]);
  const [previousDraft, setPreviousDraft] = useState<EventData | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("identity");
  const [compareMode, setCompareMode] = useState<CompareMode>("edited");
  const [focusField, setFocusField] = useState<EventField>();
  const [refineInstruction, setRefineInstruction] = useState("");
  const [refineTarget, setRefineTarget] = useState<EventField>("slogan");
  const [approval, setApproval] = useState<EventField[]>();
  const [applied, setApplied] = useState(0);
  const [familyOverride, setFamilyOverride] = useState<ArtisticFamilyId | undefined>();
  const [adjustment, setAdjustment] = useState<PhotoAdjustment>(DEFAULT_PHOTO_ADJUSTMENT);

  const input = { ...brief, ...(capacity ? { capacity: Number(capacity) } : {}) };
  const available =
    ["generative", "test"].includes(ai.mode) &&
    !ai.busy &&
    !approval &&
    !!brief.concept.trim() &&
    (!capacity || (Number.isInteger(Number(capacity)) && Number(capacity) >= 1 && Number(capacity) <= 100000));

  const generate = async (field?: EventField, customInstruction?: string) => {
    setApplied(0);
    const enrichedBrief = customInstruction?.trim()
      ? {
          ...input,
          preferences: [input.preferences, `Refinar ${field ? fieldLabels[field] : "propuesta"}: ${customInstruction.trim()}`]
            .filter(Boolean)
            .join(" · ")
            .slice(0, 1000),
        }
      : input;
    const result = await ai.request<unknown>(
      field ? "/api/ai/events/refine" : "/api/ai/events/proposal",
      field
        ? { brief: enrichedBrief, field, current: proposal[field] ?? eventFieldValue(event, field) }
        : enrichedBrief,
    );
    const parsed = parseEventProposal(result);
    if (parsed) {
      if (Object.keys(proposal).length) {
        setRevisions((prev) => [
          { proposal, label: field ? `Antes de refinar ${fieldLabels[field]}` : `Propuesta #${prev.length + 1}` },
          ...prev.slice(0, 7),
        ]);
      }
      if (!field) {
        setFocusField(undefined);
        setGeneratedSnapshot(parsed);
        setProposal(parsed);
        setSelected(eventFieldNames.filter((k) => Object.hasOwn(parsed, k)));
        setCompareMode("edited");
      } else {
        setProposal((current) => ({ ...current, ...parsed }));
        setSelected((current) => (current.includes(field) ? current : [...current, field]));
        setRefineInstruction("");
      }
    }
  };

  const fields = eventFieldNames.filter((field) => Object.hasOwn(proposal, field));
  const field = focusField && fields.includes(focusField) ? focusField : undefined;
  const validProposal = Object.fromEntries(
    fields.filter((key) => valid(eventFields[key], proposal[key])).map((key) => [key, proposal[key]]),
  );
  const validFields = fields.filter((key) => Object.hasOwn(validProposal, key));

  const previewSource =
    compareMode === "draft"
      ? event
      : compareMode === "generated" && Object.keys(generatedSnapshot).length
        ? applyReviewedProposal(event, generatedSnapshot, eventFieldNames)
        : applyReviewedProposal(event, validProposal, fields);

  const previewEvent = { ...previewSource, category: brief.category.trim() || previewSource.category };
  const resolvedFamily = resolveArtisticFamily({
    category: previewEvent.category,
    name: previewEvent.name,
    slogan: previewEvent.slogan,
    artDirection: previewEvent.artDirection,
    description: previewEvent.description,
    explicitFamily: familyOverride,
  });

  const activeStep = approval ? 4 : fields.length ? (focusField || refineInstruction ? 3 : 2) : 1;

  const examples = [
    [
      "Qallariy: Awqaq Festival",
      "Festival nocturno de música electrónica en Ayacucho, Perú, que fusiona sonidos andinos con melodic techno y electrónica experimental. Aforo referencial: 3000. Sectores General 1800, Preferencial 800 y VIP 400. Paleta #0B061A, #4B1FA2 y #F0C656.",
    ],
    [
      "Pulso Urbano",
      "Liga de improvisación y hip hop urbano en escenario industrial de alto contraste, energía nocturna y acento naranja intenso.",
    ],
    [
      "Festival alternativo",
      "Festival nocturno de música alternativa en Ayacucho, Perú, para jóvenes de 18 a 35 años. Estética underground, cinematográfica y futurista. Aforo referencial de 2000 personas, sectores General, Preferencial y VIP.",
    ],
    [
      "Sesión acústica",
      "Concierto acústico íntimo en un auditorio, con una atmósfera cálida y una dirección fotográfica inspirada en las texturas de madera.",
    ],
    [
      "Festival tropical",
      "Festival al aire libre de cumbia y ritmos tropicales, para público de todas las edades. Composición fotográfica luminosa y paleta de colores cítricos.",
    ],
  ];

  const tabFields: Record<Exclude<InspectorTab, "history">, readonly EventField[]> = {
    identity: ["name", "slogan", "shortDescription", "description"],
    visual: ["primaryColor", "secondaryColor", "accentColor", "typography", "composition", "coverTreatment", "bannerTreatment", "artDirection", "photoDirection"],
    commercial: ["promotionalCopy", "commercialStrategy"],
  };

  return (
    <section className="creative-studio cw-workspace" data-ai-state={ai.phase} aria-labelledby="creative-studio-title">
      {/* Cabecera Creative Workspace + Stepper visual */}
      <header className="cw-header">
        <div className="cw-header__brand">
          <AforoBrandMark variant="intelligence" size={22} loading={ai.busy} />
          <div>
            <span className="cw-header__title">aforo intelligence</span>
            <small className="cw-header__sub">Creative Workspace</small>
          </div>
        </div>
        <ol className="cw-stepper" aria-label="Flujo creativo">
          {[
            [1, "01 Concepto"],
            [2, "02 Identidad"],
            [3, "03 Refinamiento"],
            [4, "04 Aprobación"],
          ].map(([num, label]) => (
            <li key={String(num)} className={activeStep === num ? "is-active" : activeStep > Number(num) ? "is-done" : ""}>
              {label}
            </li>
          ))}
        </ol>
      </header>

      {/* Fase 01: Concepto */}
      <div className="cw-concept-panel">
        <div className="cw-concept-head">
          <h2 id="creative-studio-title">Dale identidad a tu evento.</h2>
          <p>Describe el concepto y explora una dirección creativa lista para previsualizar, refinar por campo y aprobar sin sobrescribir tu borrador automáticamente.</p>
        </div>

        <div className="cw-brief-box">
          <label className="ai-brief">
            Describe tu evento
            <textarea
              rows={3}
              maxLength={1800}
              value={brief.concept}
              placeholder="Ej. Liga de improvisación urbana en Ayacucho con estética industrial de alto contraste, o festival nocturno de música alternativa…"
              onChange={(e) => setBrief({ ...brief, concept: e.target.value })}
            />
          </label>

          <div className="creative-examples" aria-label="Usar un ejemplo de descripción">
            {examples.map(([label, concept]) => (
              <button
                key={label}
                type="button"
                disabled={ai.busy}
                aria-pressed={brief.concept === concept}
                onClick={() => {
                  if (label === "Qallariy: Awqaq Festival") {
                    setBrief({ ...brief, concept, location: event.place || "Ayacucho, Perú", category: "Electrónica andina" });
                    setCapacity("3000");
                  } else if (label === "Pulso Urbano") {
                    setBrief({ ...brief, concept, location: event.place || "Lima, Perú", category: "Urbana" });
                    setCapacity("1200");
                  } else {
                    setBrief({ ...brief, concept, location: event.place, category: "" });
                    setCapacity("");
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <details className="ai-options">
            <summary>Detalles avanzados (género, ciudad, público, estilo, aforo)</summary>
            <div className="beta-fields ai-options-grid">
              {(Object.keys(briefLabels) as (keyof typeof briefLabels)[]).map((key) => (
                <label key={key}>
                  {briefLabels[key]}
                  <input
                    maxLength={maxima[key]}
                    value={brief[key]}
                    onChange={(e) => setBrief({ ...brief, [key]: e.target.value })}
                  />
                </label>
              ))}
              <label>
                Capacidad referencial
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step={1}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </label>
            </div>
          </details>

          <div className="ai-actions cw-brief-actions">
            <button type="button" className="primary" disabled={!available} onClick={() => void generate()}>
              <Sparkles size={16} aria-hidden="true" />
              {ai.busy ? "Generando dirección creativa…" : ai.failed ? "Reintentar generación" : fields.length ? "Generar nueva alternativa" : "Generar propuesta"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            <IntelligenceStatus ai={ai} />
          </div>
        </div>
      </div>

      {/* Skeleton ajustado durante la primera generación */}
      {ai.busy && !fields.length && (
        <div className="cw-skeleton-grid" aria-busy="true" aria-label="Generando propuesta creativa">
          <div className="cw-skeleton-stage">
            <div className="cw-skel cw-skel--hero" />
            <div className="cw-skel cw-skel--title" />
            <div className="cw-skel cw-skel--line" />
            <div className="cw-skel cw-skel--dots" />
          </div>
          <div className="cw-skeleton-inspector">
            <div className="cw-skel cw-skel--tabs" />
            <div className="cw-skel cw-skel--card" />
            <div className="cw-skel cw-skel--card" />
          </div>
        </div>
      )}

      {/* Fases 02–04: Espacio Creativo Protagonista + Panel Contextual Agrupado */}
      {!!fields.length && (
        <div className="cw-studio-grid">
          {/* Columna izquierda: Vista previa comercial protagonista */}
          <div className="cw-canvas-col">
            <div className="cw-canvas-toolbar">
              <div className="cw-compare-switch" role="group" aria-label="Comparar versión en vista previa">
                <button
                  type="button"
                  aria-pressed={compareMode === "edited"}
                  onClick={() => setCompareMode("edited")}
                >
                  Propuesta editada
                </button>
                <button
                  type="button"
                  aria-pressed={compareMode === "generated"}
                  disabled={!Object.keys(generatedSnapshot).length}
                  onClick={() => setCompareMode("generated")}
                >
                  Propuesta generada
                </button>
                <button
                  type="button"
                  aria-pressed={compareMode === "draft"}
                  onClick={() => setCompareMode("draft")}
                >
                  Borrador actual
                </button>
              </div>

              <div className="cw-quick-alts" aria-label="Alternativas rápidas">
                <button type="button" className="cw-mini-btn" disabled={!available} onClick={() => void generate("name")}>
                  <RotateCcw size={13} aria-hidden="true" /> Nombre
                </button>
                <button type="button" className="cw-mini-btn" disabled={!available} onClick={() => void generate("slogan")}>
                  <RotateCcw size={13} aria-hidden="true" /> Eslogan
                </button>
                <button type="button" className="cw-mini-btn" disabled={!available} onClick={() => void generate("artDirection")}>
                  <RotateCcw size={13} aria-hidden="true" /> Dirección
                </button>
              </div>
            </div>

            <CommercialIdentity
              event={previewEvent}
              force
              familyOverride={familyOverride}
              adjustment={adjustment}
              showFormatSwitcher
            />

            {/* Selector rápido de familia artística y ajuste de encuadre */}
            <div className="cw-canvas-extras">
              <div className="cw-family-row">
                <span className="cw-label-xs">Familia artística ({resolvedFamily.label})</span>
                <div className="cw-family-pills">
                  {ARTISTIC_FAMILIES.map((fam) => (
                    <button
                      key={fam.id}
                      type="button"
                      className="cw-pill-btn"
                      aria-pressed={(familyOverride ?? resolvedFamily.id) === fam.id}
                      onClick={() => {
                        setFamilyOverride(fam.id);
                        setProposal((cur) => ({
                          ...cur,
                          ...fam.defaultPalette,
                          typography: fam.typography,
                          composition: fam.composition,
                          coverTreatment: fam.treatment,
                        }));
                      }}
                    >
                      <i style={{ backgroundColor: fam.defaultPalette.accentColor }} />
                      {fam.label.replace("Identidad ", "")}
                    </button>
                  ))}
                </div>
              </div>

              <div className="cw-photo-controls cw-photo-controls--compact">
                <label>
                  Encuadre
                  <select value={adjustment.position} onChange={(e) => setAdjustment((a) => ({ ...a, position: e.target.value }))}>
                    <option value="50% 25%">Superior</option>
                    <option value="50% 42%">Equilibrado</option>
                    <option value="50% 60%">Inferior</option>
                  </select>
                </label>
                <label>
                  Contraste
                  <select value={adjustment.contrast} onChange={(e) => setAdjustment((a) => ({ ...a, contrast: e.target.value as PhotoAdjustment["contrast"] }))}>
                    <option value="normal">Natural</option>
                    <option value="high">Alto</option>
                    <option value="soft">Suave</option>
                  </select>
                </label>
                <label>
                  Scrim ({Math.round(adjustment.overlay * 100)}%)
                  <input type="range" min={15} max={80} value={Math.round(adjustment.overlay * 100)}
                    onChange={(e) => setAdjustment((a) => ({ ...a, overlay: Number(e.target.value) / 100 }))} />
                </label>
              </div>
            </div>
          </div>

          {/* Columna derecha: Panel contextual de propiedades agrupadas + Refinamiento + Aprobación */}
          <aside className="cw-inspector-col" aria-labelledby="creative-selection-title">
            <div className="cw-approval-bar">
              <div>
                <h3 id="creative-selection-title">Aprobación y selección</h3>
                <small>{selected.length} de {fields.length} campos seleccionados</small>
              </div>
              <div className="cw-approval-buttons">
                <button
                  type="button"
                  className="primary"
                  disabled={!!approval || ai.busy || validFields.length !== fields.length}
                  onClick={() => setApproval(fields)}
                >
                  Aplicar propuesta completa
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={!!approval || ai.busy || !selected.length || selected.some((k) => !validFields.includes(k))}
                  onClick={() => setApproval(selected)}
                >
                  Aplicar selección ({selected.length})
                </button>
              </div>
            </div>

            {approval && (
              <div className="rc-confirm cw-confirm" role="group" aria-label="Confirmar propuesta">
                <p>
                  Se aplicarán <strong>{approval.length} campos</strong> al borrador local. Puedes deshacer esta aplicación antes de guardar o publicar.
                </p>
                <div className="cw-confirm-actions">
                  <button
                    type="button"
                    className="primary"
                    disabled={ai.busy}
                    onClick={() => {
                      setPreviousDraft(event);
                      onApply(acceptEventProposal(event, proposal, approval, input));
                      setApplied(approval.length);
                      setSelected([]);
                      setApproval(undefined);
                    }}
                  >
                    Confirmar aplicación
                  </button>
                  <button type="button" className="secondary" onClick={() => setApproval(undefined)}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {previousDraft && (
              <div className="cw-undo-bar" role="status">
                <span><Check size={14} aria-hidden="true" /> {applied ? `${applied} campos aplicados al borrador.` : "Propuesta aplicada."}</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    onApply(previousDraft);
                    setPreviousDraft(null);
                    setApplied(0);
                  }}
                >
                  <Undo2 size={14} aria-hidden="true" /> Deshacer aplicación
                </button>
              </div>
            )}

            {/* Refinamiento conversacional por campo sin alterar el resto */}
            <form
              className="cw-refine-box"
              onSubmit={(e) => {
                e.preventDefault();
                if (!available) return;
                void generate(refineTarget, refineInstruction);
              }}
            >
              <label className="cw-label-xs" htmlFor="cw-refine-field">Refinamiento conversacional (solo el campo elegido)</label>
              <div className="cw-refine-row">
                <select
                  id="cw-refine-field"
                  value={refineTarget}
                  onChange={(e) => setRefineTarget(e.target.value as EventField)}
                >
                  {fields.map((k) => (
                    <option key={k} value={k}>{fieldLabels[k]}</option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={200}
                  value={refineInstruction}
                  onChange={(e) => setRefineInstruction(e.target.value)}
                  placeholder="Ej. Más directo, tono nocturno y poético…"
                  aria-label="Instrucción de refinamiento"
                />
                <button type="submit" className="secondary" disabled={!available}>
                  Refinar
                </button>
              </div>
            </form>

            {/* Pestañas contextuales agrupadas */}
            <div className="cw-inspector-tabs" role="tablist" aria-label="Grupos de propiedades">
              {([
                ["identity", "Identidad"],
                ["visual", "Visual y color"],
                ["commercial", "Comercial"],
                ["history", `Historial (${revisions.length})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === key}
                  className={inspectorTab === key ? "is-active" : ""}
                  onClick={() => setInspectorTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {inspectorTab === "history" ? (
              <div className="cw-history-list">
                {revisions.length === 0 ? (
                  <p className="cw-empty-hint">Las propuestas anteriores y versiones previas al refinamiento aparecerán aquí para restaurarlas en un clic.</p>
                ) : (
                  revisions.map((rev, idx) => (
                    <div key={idx} className="cw-history-item">
                      <div>
                        <strong>{rev.proposal.name || rev.label}</strong>
                        <small>{rev.label} · {Object.keys(rev.proposal).length} campos</small>
                      </div>
                      <button
                        type="button"
                        className="secondary"
                        disabled={ai.busy}
                        onClick={() => {
                          setProposal(rev.proposal);
                          setSelected(eventFieldNames.filter((k) => Object.hasOwn(rev.proposal, k)));
                          setCompareMode("edited");
                        }}
                      >
                        Restaurar
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="cw-prop-list">
                <div className="cw-select-bar">
                  <button type="button" className="text-button" disabled={!!approval || ai.busy} onClick={() => setSelected(validFields)}>
                    Seleccionar todos
                  </button>
                  <button type="button" className="text-button" disabled={!!approval || ai.busy} onClick={() => setSelected([])}>
                    Limpiar selección
                  </button>
                </div>

                {tabFields[inspectorTab]
                  .filter((key) => fields.includes(key))
                  .map((key) => {
                    const checked = selected.includes(key);
                    const isOpen = field === key;
                    const value = proposal[key] ?? "";
                    const draftVal = eventFieldValue(event, key);
                    const changed = draftVal !== value;
                    return (
                      <div key={key} className={`cw-prop-card ${checked ? "is-selected" : ""} ${isOpen ? "is-open" : ""}`}>
                        <div className="cw-prop-row">
                          <label className="cw-prop-toggle">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!!approval || ai.busy}
                              onChange={(e) =>
                                setSelected((old) =>
                                  e.target.checked ? [...old, key] : old.filter((item) => item !== key),
                                )
                              }
                            />
                            <span className="cw-prop-name">{fieldLabels[key]}</span>
                          </label>
                          <div className="cw-prop-actions">
                            {changed && <span className="cw-diff-dot" title="Diferente al borrador actual" />}
                            <button
                              type="button"
                              className="text-button"
                              aria-expanded={isOpen}
                              aria-label={"Editar " + fieldLabels[key]}
                              onClick={() => setFocusField(isOpen ? undefined : key)}
                            >
                              {isOpen ? "Cerrar" : "Editar"}
                            </button>
                          </div>
                        </div>

                        {!isOpen && (
                          <p className="cw-prop-preview">
                            {/^#[0-9a-fA-F]{6}$/.test(value) && <i className="cw-inline-swatch" style={{ backgroundColor: value }} />}
                            {value.slice(0, 96)}{value.length > 96 ? "…" : ""}
                          </p>
                        )}

                        {isOpen && (
                          <div className="creative-field-editor cw-prop-editor">
                            <label>
                              Valor propuesto
                              <FieldInput
                                field={key}
                                value={value}
                                onChange={(next) => setProposal((current) => ({ ...current, [key]: next }))}
                              />
                            </label>
                            {!validFields.includes(key) && <small>Corrige el valor antes de aplicarlo.</small>}
                            <p className="creative-comparison">
                              <strong>En el borrador actual</strong>
                              <br />
                              {draftVal || "Sin configurar"}
                            </p>
                            <div className="ai-actions">
                              <button type="button" className="secondary" disabled={!available} onClick={() => void generate(key)}>
                                <RotateCcw size={14} aria-hidden="true" /> Regenerar
                              </button>
                              <button
                                type="button"
                                className="secondary"
                                disabled={ai.busy}
                                onClick={() => {
                                  setProposal((current) => {
                                    const copy = { ...current };
                                    delete copy[key];
                                    return copy;
                                  });
                                  setSelected((current) => current.filter((item) => item !== key));
                                }}
                              >
                                Rechazar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </aside>
        </div>
      )}

      {!!applied && !previousDraft && (
        <p className="creative-confirmation" role="status">
          {applied} campos aplicados. Puedes continuar con la fecha y la ubicación.
        </p>
      )}
    </section>
  );
}

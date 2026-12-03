import { ArrowRight, AudioLines, RotateCcw } from "lucide-react";
import { FieldInput, fieldLabels } from "./EventProposalFields";
import { CommercialIdentity } from "./EventIdentity";
import { useState } from "react";
import { eventFields, eventFieldNames, valid } from "../aiContracts";
import {
  acceptEventProposal, applyReviewedProposal, eventFieldValue, parseEventProposal, proposalGroups,
  type EventField, type EventProposal,
} from "../eventProposal";
import { IntelligenceStatus, useIntelligence } from "../intelligence";
import type { EventData } from "../models";

const briefLabels = {
  category: "Género o categoría", location: "Ubicación",
  audience: "Público objetivo", style: "Estilo visual", preferences: "Preferencias adicionales",
};
const maxima = { category: 100, location: 160, audience: 250, style: 250, preferences: 1000 };

export default function EventIntelligence({ event, onApply }: { event: EventData; onApply: (event: EventData) => void }) {
  const ai = useIntelligence();
  const [brief, setBrief] = useState({ concept: "", category: "", location: event.place, audience: "", style: "", preferences: "" });
  const [capacity, setCapacity] = useState("");
  const [proposal, setProposal] = useState<EventProposal>({});
  const [selected, setSelected] = useState<EventField[]>([]);
  const [revisions, setRevisions] = useState<EventProposal[]>([]);
  const [compare, setCompare] = useState("");
  const [focusField, setFocusField] = useState<EventField>();
  const [approval, setApproval] = useState<EventField[]>();
  const [applied, setApplied] = useState(0);
  const input = { ...brief, ...(capacity ? { capacity: Number(capacity) } : {}) };
  const available = ["generative", "test"].includes(ai.mode) && !ai.busy && !approval && !!brief.concept.trim()
    && (!capacity || (Number.isInteger(Number(capacity)) && Number(capacity) >= 1 && Number(capacity) <= 100000));
  const generate = async (field?: EventField) => {
    setApplied(0);
    const result = await ai.request<unknown>(field ? "/api/ai/events/refine" : "/api/ai/events/proposal",
      field ? { brief: input, field, current: proposal[field] ?? eventFieldValue(event, field) } : input);
    const parsed = parseEventProposal(result);
    if (parsed) {
      if (Object.keys(proposal).length) {
        setRevisions((previous) => [...previous, proposal]);
        setCompare(String(revisions.length));
      }
      if (!field) setFocusField(undefined);
      setProposal((current) => field ? { ...current, ...parsed } : parsed);
      setSelected((current) => field ? current.filter((key) => key !== field) : []);
    }
  };
  const fields = eventFieldNames.filter((field) => Object.hasOwn(proposal, field));
  const field = focusField && fields.includes(focusField) ? focusField : undefined;
  const comparison = compare === "" ? undefined : revisions[Number(compare)];
  const validProposal = Object.fromEntries(fields.filter((key) =>
    valid(eventFields[key], proposal[key])).map((key) => [key, proposal[key]]));
  const preview = applyReviewedProposal(event, validProposal, fields);
  const validFields = fields.filter((key) => Object.hasOwn(validProposal, key));
  const previewEvent = { ...preview, category: brief.category.trim() || preview.category };
  const examples = [
    ["Qallariy: Awqaq Festival", "Festival nocturno de música electrónica en Ayacucho, Perú, que fusiona sonidos andinos con melodic techno y electrónica experimental. Aforo referencial: 3000. Sectores General 1800, Preferencial 800 y VIP 400. Paleta #0B061A, #4B1FA2 y #F0C656."],
    ["Festival alternativo", "Festival nocturno de música alternativa en Ayacucho, Perú, para jóvenes de 18 a 35 años. Estética underground, cinematográfica y futurista. Aforo referencial de 2000 personas, sectores General, Preferencial y VIP."],
    ["Sesión acústica", "Concierto acústico íntimo en un auditorio, con una atmósfera cálida y una dirección fotográfica inspirada en las texturas de madera."],
    ["Club electrónico", "Noche de electrónica en un club para amantes del techno. Estética industrial en blanco y negro, con un color de señalización intenso."],
    ["Festival tropical", "Festival al aire libre de cumbia y ritmos tropicales, para público de todas las edades. Composición fotográfica luminosa y paleta de colores cítricos."],
  ];
  return <section className="creative-studio" aria-labelledby="creative-studio-title">
    <div className="creative-intro">
      <header>
        <span className="creative-kicker"><AudioLines size={18} aria-hidden="true" /> AFORO Intelligence</span>
        <h2 id="creative-studio-title">Dale identidad a tu evento.</h2>
        <p>Cuéntanos cómo quieres que se sienta. Explora una dirección creativa y llévate al borrador los elementos que encajen con tu idea.</p>
      </header>
      <div className="creative-brief">
        <label className="ai-brief">Describe tu evento
          <textarea rows={4} maxLength={1800} value={brief.concept}
            placeholder="Por ejemplo: un festival nocturno de música alternativa en Ayacucho, con estética cinematográfica…"
            onChange={(e) => setBrief({ ...brief, concept: e.target.value })} />
        </label>
        <div className="creative-examples" aria-label="Usar un ejemplo de descripción">
          {examples.map(([label, concept]) => <button key={label} type="button" disabled={ai.busy}
            aria-pressed={brief.concept === concept}
            onClick={() => {
              if (label === "Qallariy: Awqaq Festival") {
                setBrief({ ...brief, concept, location: event.place || "Ayacucho, Perú", category: "Electrónica andina" });
                setCapacity("3000");
              } else {
                setBrief({ ...brief, concept, location: event.place, category: "" });
                setCapacity("");
              }
            }}>{label}</button>)}
        </div>
        <details className="ai-options">
          <summary>Detalles avanzados</summary>
          <div className="beta-fields ai-options-grid">
            {(Object.keys(briefLabels) as (keyof typeof briefLabels)[]).map((key) => <label key={key}>
              {briefLabels[key]}
              <input maxLength={maxima[key]} value={brief[key]}
                onChange={(e) => setBrief({ ...brief, [key]: e.target.value })} />
            </label>)}
            <label>Capacidad referencial
              <input type="number" min={1} max={100000} step={1} value={capacity}
                onChange={(e) => setCapacity(e.target.value)} />
            </label>
          </div>
        </details>
        <div className="ai-actions">
          <button type="button" className="primary" disabled={!available} onClick={() => void generate()}>
            {ai.busy ? "Generando…" : ai.failed ? "Reintentar generación" : fields.length ? "Generar otra propuesta" : "Generar propuesta"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
          <IntelligenceStatus ai={ai} />
        </div>
      </div>
    </div>
    {!!fields.length && <div className="creative-review">
      <div className="creative-preview">
        <h3>Vista comercial</h3>
        <CommercialIdentity event={previewEvent} force />
        <div className="creative-palette" aria-label="Paleta propuesta">
          {(["primaryColor", "secondaryColor", "accentColor"] as const).map((key) => {
            const color = eventFieldValue(preview, key);
            return color && <div key={key}><i style={{ backgroundColor: color }} /><span>{fieldLabels[key]}<code>{color}</code></span></div>;
          })}
        </div>
        {preview.artDirection && <details><summary>Dirección artística propuesta</summary><p>{preview.artDirection}</p></details>}
        {preview.description && <details><summary>Descripción comercial</summary><p>{preview.description}</p></details>}
        <small>La dirección artística se aplica mediante diseño gráfico y recursos cargados.</small>
      </div>
      <section className="creative-selection" aria-labelledby="creative-selection-title">
        <h3 id="creative-selection-title">Tu selección</h3>
        <div className="rc-review-actions">
          <button type="button" className="primary" disabled={!!approval || ai.busy || validFields.length !== fields.length}
            onClick={() => setApproval(fields)}>Aplicar propuesta completa</button>
          <button type="button" className="secondary" disabled={!!approval || ai.busy || !selected.length || selected.some((key) => !validFields.includes(key))}
            onClick={() => setApproval(selected)}>Aplicar selección ({selected.length})</button>
        </div>
        <div className="rc-review-actions">
          <button type="button" className="text-button" disabled={!!approval || ai.busy} onClick={() => setSelected(validFields)}>Seleccionar todos</button>
          <button type="button" className="text-button" disabled={!!approval || ai.busy} onClick={() => setSelected([])}>Deseleccionar todos</button>
        </div>
        {approval && <div className="rc-confirm" role="group" aria-label="Confirmar propuesta">
          <p>Se aplicarán {approval.length} campos. Los valores anteriores de esos campos se reemplazarán. Los detalles que ingresaste podrán completar los datos de planificación vacíos.</p>
          <button type="button" className="primary" disabled={ai.busy} onClick={() => {
            onApply(acceptEventProposal(event, proposal, approval, input));
            setApplied(approval.length);
            setSelected([]);
            setCompare("");
            setApproval(undefined);
          }}>Confirmar aplicación</button>
          <button type="button" className="secondary" onClick={() => setApproval(undefined)}>Cancelar</button>
        </div>}
        {!!revisions.length && <label className="rc-comparison">Comparar con
          <select value={compare} onChange={(e) => setCompare(e.target.value)}>
            <option value="">Borrador actual</option>
            {revisions.map((_, index) => <option key={index} value={index}>Propuesta anterior {index + 1}</option>)}
          </select>
        </label>}
        {proposalGroups.map((group) => {
          const keys = group.fields.filter((key) => fields.includes(key));
          if (!keys.length) return null;
          const every = keys.every((key) => selected.includes(key));
          return <fieldset className="rc-field-group" key={group.label} disabled={!!approval}>
            <legend>{group.label}</legend>
            <button type="button" className="text-button" disabled={ai.busy}
              onClick={() => setSelected((old) => every ? old.filter((key) => !keys.some((member) => member === key)) :
                [...new Set([...old, ...keys.filter((key) => validFields.includes(key))])])}>
              {every ? "Deseleccionar grupo" : "Seleccionar grupo"}
            </button>
            {keys.map((key) => <div key={key}>
              <div className="rc-field-row">
                <label><input type="checkbox" checked={selected.includes(key)} disabled={ai.busy}
                  onChange={(e) => setSelected((old) => e.target.checked ? [...old, key] : old.filter((item) => item !== key))} />
                  {fieldLabels[key]}</label>
                <button type="button" className="text-button" aria-expanded={field === key}
                  aria-label={"Editar " + fieldLabels[key]}
                  onClick={() => setFocusField(field === key ? undefined : key)}>{field === key ? "Cerrar" : "Editar"}</button>
              </div>
              {field === key && <div className="creative-field-editor">
                <label>Valor propuesto
                  <FieldInput field={key} value={proposal[key] ?? ""} onChange={(value) =>
                    setProposal((current) => ({ ...current, [key]: value }))} />
                </label>
                {!validFields.includes(key) && <small>Corrige el valor antes de aplicarlo.</small>}
                <p className="creative-comparison"><strong>{comparison ? "Valor anterior" : "Valor en el borrador"}</strong>
                  <br />{(comparison ? comparison[key] : eventFieldValue(event, key)) || "Sin configurar"}</p>
                <div className="ai-actions">
                  <button type="button" className="secondary" disabled={!available} onClick={() => void generate(key)}><RotateCcw size={15} aria-hidden="true" /> Regenerar</button>
                  <button type="button" className="secondary" disabled={ai.busy} onClick={() => {
                    setProposal((current) => {
                      const copy = { ...current };
                      delete copy[key];
                      return copy;
                    });
                    setSelected((current) => current.filter((item) => item !== key));
                  }}>Rechazar</button>
                </div>
              </div>}
            </div>)}
          </fieldset>;
        })}
      </section>
    </div>}
    {!!applied && <p className="creative-confirmation" role="status">{applied} campos aplicados. Puedes continuar con la fecha y la ubicación.</p>}
  </section>;
}
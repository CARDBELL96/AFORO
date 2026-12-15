import { useState } from "react";
import { AforoBrandMark } from "../components/AforoBrand";
import { templatesAI, type VenueProposal } from "../aiContracts";
import { IntelligenceStatus, useIntelligence } from "../intelligence";
import { design, overlaps, validateVenue, type Commitment, type Venue } from "../venue";

export function materializeVenue(proposal: VenueProposal, locks: Commitment): Venue | undefined {
  if (Object.values(locks).some((lock) => lock.issued > 0 || lock.held > 0)) return;
  const sectors = proposal.sectors.map((sector) => ({ ...sector, id: crypto.randomUUID() }));
  const next = { sectors, plan: design(proposal.template, sectors) };
  if (validateVenue(next, locks)) return;
  // Fit the template slots without moving the stage or bypassing collision checks.
  for (let attempt = 0; attempt <= 8; attempt++) {
    const conflicts = overlaps(next.plan).filter((clash) => !clash.intentional);
    if (!conflicts.length) return next;
    const ids = new Set(conflicts.flatMap(({ a, b }) => [a, b]));
    next.plan = {
      ...next.plan,
      elements: next.plan.elements.map((element) =>
        element.kind === "sector" && ids.has(element.id)
          ? { ...element, width: element.width * .88, height: element.height * .88 }
          : element,
      ),
    };
    if (validateVenue(next, locks)) return;
  }
}

export default function VenueIntelligence({ venue, locks, onApply, renderPreview, category = "", notes = "", locationContext = "" }: {
  category?: string; notes?: string; locationContext?: string;
  venue: Venue; locks: Commitment; onApply: (venue: Venue) => void;
  renderPreview: (venue: Venue) => React.ReactNode;
}) {
  const ai = useIntelligence();
  const [brief, setBrief] = useState({
    template: venue.plan.template, capacity: venue.sectors.reduce((sum, sector) => sum + sector.capacity, 0),
    dimensions: "", category: category.slice(0, 120), sectors: venue.sectors.map((sector) => sector.name).join(", ").slice(0, 400), preferences: notes.slice(0, 800),
  });
  const [result, setResult] = useState<{ proposal: VenueProposal; preview?: Venue }>();
  const [message, setMessage] = useState("");
  const locked = Object.values(locks).some((lock) => lock.issued + lock.held > 0);
  return <details className="ai-panel" data-ai-state={ai.phase}>
    <summary><AforoBrandMark variant="intelligence" size={18} loading={ai.busy} /> Sugerir sectores con aforo intelligence</summary>
    {locationContext && <details><summary>Contexto confirmado por la organización</summary><p>{locationContext}</p></details>}
    <p>Distribución conceptual. El aforo autorizado y la evacuación se revisan por separado.</p>
    <div className="beta-fields">
      <label>Recinto<select value={brief.template} onChange={(e) => setBrief({ ...brief, template: e.target.value as VenueProposal["template"] })}>
        {templatesAI.map((template) => <option key={template}>{template}</option>)}
      </select></label>
      <label>Aforo solicitado<input type="number" min={1} max={100000} step={1} value={brief.capacity}
        onChange={(e) => setBrief({ ...brief, capacity: Number(e.target.value) })} /></label>
      {([
        ["dimensions", "Dimensiones", 160], ["category", "Categoría", 120],
        ["sectors", "Sectores deseados", 400], ["preferences", "Preferencias", 800],
      ] as const).map(([key, label, max]) => <label key={key}>{label}
        <input maxLength={max} value={brief[key]} onChange={(e) => setBrief({ ...brief, [key]: e.target.value })} />
      </label>)}
    </div>
    <button type="button" className="secondary" disabled={ai.busy || !["generative", "test"].includes(ai.mode)}
      onClick={async () => {
        setMessage("");
        const proposal = await ai.request<VenueProposal>("/api/ai/venues/suggest", { ...brief, preferences: locationContext ? locationContext.slice(0, 650) + "\n" + brief.preferences.slice(0, 149) : brief.preferences });
        if (proposal) setResult({ proposal, preview: materializeVenue(proposal, {}) });
      }}>Generar distribución</button>
    <IntelligenceStatus ai={ai} />
    {result && <section className="ai-venue-result">
      <h4>{result.proposal.template}</h4><p>{result.proposal.distribution}</p>
      <ul>{result.proposal.sectors.map((sector) => <li key={sector.name}>
        {sector.name} · {sector.capacity} plazas · S/ {sector.price} · {sector.color}
      </li>)}</ul>
      {result.preview ? renderPreview(result.preview) : <p>La plantilla no admite esta distribución sin conflictos.</p>}
      {locked && <p>El plano tiene ventas o reservas. La propuesta queda disponible para consulta.</p>}
      <button type="button" className="primary" disabled={locked || !result.preview || ai.busy}
        onClick={() => {
          if (!result.preview || locked || validateVenue(result.preview, locks)) return;
          onApply(result.preview);
          setResult(undefined);
          setMessage("Distribución aplicada al borrador del recinto.");
        }}>Reemplazar plano del borrador</button>
    </section>}
    {message && <p role="status">{message}</p>}
  </details>;
}

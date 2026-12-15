import { Sparkles } from "lucide-react";
import type { SalesInsight } from "../aiContracts";
import { useState } from "react";
import { AforoBrandMark } from "../components/AforoBrand";
import { IntelligenceStatus, useIntelligence } from "../intelligence";

export default function SalesIntelligence({ context, sectorLabels }: { context: unknown; sectorLabels: string[] }) {
  const ai = useIntelligence();
  const [result, setResult] = useState<SalesInsight>();
  return <details className="ai-panel" data-ai-state={ai.phase}>
    <summary><AforoBrandMark variant="intelligence" size={18} loading={ai.busy} /> Analizar filtros con aforo intelligence</summary>
    <p>Se envían agregados DEMO. Los sectores se identifican mediante números.</p>
    <button type="button" className="secondary" disabled={ai.busy || !["generative", "test"].includes(ai.mode)}
      onClick={async () => {
        const next = await ai.request<SalesInsight>("/api/ai/sales/insights", context);
        if (next) setResult(next);
      }}>{ai.busy?"Analizando…":ai.failed?"Reintentar análisis":"Generar análisis"}</button>
    <IntelligenceStatus ai={ai} />
    {result && <section className="ai-results">
      <h3>Resumen ejecutivo</h3><p>{result.summary}</p>
      {([
        ["Observaciones", result.observations], ["Sectores con bajo rendimiento", result.lowPerformance],
        ["Recomendaciones", result.recommendations], ["Alertas", result.alerts], ["Limitaciones", result.limitations],
      ] as const).filter(([, items]) => items.length).map(([title, items]) => <section key={title}>
        <h4>{title}</h4><ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
      </section>)}
      {!!sectorLabels.length && <details><summary>Correspondencia de sectores</summary>
        <ol>{sectorLabels.map((label, index) => <li key={index}>{label}</li>)}</ol>
      </details>}
    </section>}
  </details>;
}

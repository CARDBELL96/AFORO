import { eventFields } from "../aiContracts";
import type { EventField } from "../eventProposal";

export const fieldLabels: Record<EventField, string> = {
  name: "Nombre", slogan: "Eslogan", description: "Descripción comercial",
  shortDescription: "Descripción breve", artDirection: "Dirección artística",
  primaryColor: "Primario", secondaryColor: "Secundario", accentColor: "Acento",
  typography: "Tipografía", composition: "Composición", photoDirection: "Dirección fotográfica",
  coverTreatment: "Tratamiento de portada", bannerTreatment: "Tratamiento de banner",
  promotionalCopy: "Texto promocional", commercialStrategy: "Estrategia comercial",
};

export function FieldInput({ field, value, onChange }: {
  field: EventField; value: string; onChange: (value: string) => void;
}) {
  const rule = eventFields[field];
  if (rule.enum) return <select value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">Seleccionar</option>
    {rule.enum.map((option) => <option key={option}>{option}</option>)}
  </select>;
  if ((rule.maxLength ?? 0) > 200) return <textarea rows={3} maxLength={rule.maxLength}
    value={value} onChange={(e) => onChange(e.target.value)} />;
  return <input value={value} maxLength={rule.maxLength ?? 7} onChange={(e) => onChange(e.target.value)} />;
}



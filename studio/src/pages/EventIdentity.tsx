import { useState, type ReactNode, type CSSProperties } from "react";
import { eventFields, fonts, layouts, treatments, valid } from "../aiContracts";
import { eventFieldValue, paletteFields, type EventField } from "../eventProposal";
import type { EventData } from "../models";
import { EventImage } from "../media";
import { FieldInput, fieldLabels } from "./EventProposalFields";

const creativeFields = ["slogan", "shortDescription", "artDirection", "photoDirection", "promotionalCopy", "commercialStrategy"] as const;
const colorDefaults = ["#212129", "#18181f", "#ff795f"];

export function IdentityFields({ event, onChange, resources }: {
  event: EventData; onChange: (changes: Partial<EventData>) => void; resources: ReactNode;
}) {
  const [area, setArea] = useState(0);
  const [creativeField, setCreativeField] = useState<typeof creativeFields[number]>("slogan");
  const setField = (field: EventField, value: string) => {
    if (field === "slogan" || field === "artDirection") onChange({ [field]: value });
    else if (field !== "name" && field !== "description") onChange({ identity: { ...event.identity, [field]: value } });
  };
  return <div className="rc-identity-workspace">
    <div className="rc-identity-controls">
      <div className="creation-mode" role="group" aria-label="Áreas del estudio creativo">
        {["Color", "Tipografía", "Recursos", "Dirección creativa"].map((label, index) =>
          <button key={label} type="button" aria-pressed={index === area} onClick={() => setArea(index)}>{label}</button>)}
      </div>
      {area === 0 && <section>
        <h3>Identidad cromática</h3>
        <div className="rc-color-grid">
          {paletteFields.map((field, index) => {
            const value = eventFieldValue(event, field);
            const validColor = valid(eventFields[field], value);
            return <div key={field}>
              <label className="rc-swatch">
                <input type="color" aria-label={"Selector de color " + fieldLabels[field]}
                  value={validColor ? value : colorDefaults[index]} onChange={(e) => setField(field, e.target.value)} />
              </label>
              <label>{fieldLabels[field]}
                <input value={value} maxLength={7} placeholder={colorDefaults[index]}
                  aria-invalid={!!value && !validColor} onChange={(e) => setField(field, e.target.value)} />
              </label>
              {value && !validColor && <small>Usa #RRGGBB.</small>}
            </div>;
          })}
        </div>
        {event.proposedPalette && <button type="button" className="secondary" onClick={() =>
          onChange({ identity: { ...event.identity, ...event.proposedPalette } })}>Recuperar paleta de Gemini</button>}
      </section>}
      {area === 1 && <section>
        <h3>Tipografía y composición</h3>
        <div className="rc-option-grid">
          {fonts.map((font) => <button key={font} type="button" aria-pressed={(event.identity?.typography || "Manrope") === font}
            onClick={() => setField("typography", font)}><small>{font}</small><strong style={{ fontFamily: font }}>{event.name || "Tu evento"}</strong></button>)}
          {layouts.map((layout) => <button key={layout} type="button" aria-pressed={(event.identity?.composition || "editorial") === layout}
            onClick={() => setField("composition", layout)}><span aria-hidden="true" className="rc-layout-sample" data-layout={layout}><i /><i /><i /></span>
            {layout === "editorial" ? "Editorial" : "Centrada"}</button>)}
        </div>
      </section>}
      {area === 2 && <section>
        <h3>Recursos gráficos</h3>
        {resources}
        {(["cover", "banner"] as const).map((kind) => {
          const field = kind === "cover" ? "coverTreatment" : "bannerTreatment";
          return <fieldset className="rc-field-group" key={kind}>
            <legend>{fieldLabels[field]}</legend>
            <div className="rc-option-grid rc-treatments">
              {treatments.map((treatment) => <button key={treatment} type="button"
                aria-pressed={(event.identity?.[field] || "natural") === treatment} onClick={() => setField(field, treatment)}>
                <EventImage kind={kind} event={{ ...event, identity: { ...event.identity, [field]: treatment } }} />
                {treatment}
              </button>)}
            </div>
          </fieldset>;
        })}
      </section>}
      {area === 3 && <section>
        <h3>Dirección creativa y comercial</h3>
        <div className="rc-option-grid">
          {creativeFields.map((field) => <button key={field} type="button" aria-pressed={field === creativeField}
            onClick={() => setCreativeField(field)}>{fieldLabels[field]}</button>)}
        </div>
        <label className="rc-creative-editor">{fieldLabels[creativeField]}
          <FieldInput field={creativeField} value={eventFieldValue(event, creativeField)}
            onChange={(value) => setField(creativeField, value)} />
        </label>
      </section>}
    </div>
    <aside className="rc-live-preview" aria-label="Vista comercial en tiempo real">
      <h3>Vista comercial</h3>
      <CommercialIdentity event={event} force />
    </aside>
  </div>;
}

function contrast(hex: string) {
  const rgb = hex.slice(1).match(/../g)!.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2] > .179 ? "#000" : "#fff";
}

export function CommercialIdentity({ event, force = false }: { event: EventData; force?: boolean }) {
  const meta = event.identity;
  if (!force && !meta && !event.slogan && !event.artDirection) return null;
  const get = (field: EventField, fallback = "") => {
    const value = eventFieldValue(event, field);
    return valid(eventFields[field], value) ? value : fallback;
  };
  const primary = get("primaryColor", "#212129");
  const secondary = get("secondaryColor", "#18181f");
  const accent = get("accentColor", "#ff795f");
  const visual = {
    "--event-primary": primary, "--event-secondary": secondary, "--event-accent": accent,
    "--event-ink": contrast(primary), "--event-banner-ink": contrast(secondary),
    fontFamily: get("typography", "Manrope") + ", sans-serif",
  } as CSSProperties;
  return <article className="ai-identity" data-layout={get("composition", "editorial")} style={visual}>
    <div className="ai-banner" data-treatment={get("bannerTreatment")}>
      <EventImage event={event} kind="banner" />
    </div>
    <div className="ai-identity-content">
      <div className="ai-cover" data-treatment={get("coverTreatment")}><EventImage event={event} kind="cover" /></div>
      <div>
        {event.category && <small>{event.category}</small>}
        <h2>{event.name || "Nombre del evento"}</h2>
        {get("slogan") && <strong>{get("slogan")}</strong>}
        <p>{get("shortDescription", event.description)}</p>

      </div>
    </div>
    {get("promotionalCopy") && <details><summary>Texto promocional</summary><p>{get("promotionalCopy")}</p></details>}
    {(get("photoDirection") || get("artDirection") || get("commercialStrategy")) && <details>
      <summary>Notas para producción</summary>
      {[get("photoDirection"), get("artDirection"), get("commercialStrategy")].filter(Boolean).map((note, index) => <p key={index}>{note}</p>)}
    </details>}
  </article>;
}

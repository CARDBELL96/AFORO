import { useState, type ReactNode, type CSSProperties } from "react";
import { eventFields, fonts, layouts, treatments, valid } from "../aiContracts";
import { eventFieldValue, paletteFields, type EventField } from "../eventProposal";
import type { EventData } from "../models";
import { EventImage } from "../media";
import { FieldInput, fieldLabels } from "./EventProposalFields";
import {
  accessibleInkOn,
  ARTISTIC_FAMILIES,
  DEFAULT_PHOTO_ADJUSTMENT,
  resolveArtisticFamily,
  VISUAL_PROVIDER_CAPABILITY,
  type ArtisticFamilyId,
  type PhotoAdjustment,
} from "../lib/artistic-identity";

const creativeFields = ["slogan", "shortDescription", "artDirection", "photoDirection", "promotionalCopy", "commercialStrategy"] as const;
const colorDefaults = ["#141519", "#262830", "#ff5538"];

export type PreviewFormat = "desktop" | "mobile" | "card" | "ticket" | "og";

const FORMAT_LABELS: Record<PreviewFormat, string> = {
  desktop: "Escritorio",
  mobile: "Móvil",
  card: "Tarjeta",
  ticket: "Boleto",
  og: "Open Graph",
};

export function IdentityFields({ event, onChange, resources }: {
  event: EventData; onChange: (changes: Partial<EventData>) => void; resources: ReactNode;
}) {
  const [area, setArea] = useState(0);
  const [creativeField, setCreativeField] = useState<typeof creativeFields[number]>("slogan");
  const [familyOverride, setFamilyOverride] = useState<ArtisticFamilyId | undefined>();
  const [adjustment, setAdjustment] = useState<PhotoAdjustment>(DEFAULT_PHOTO_ADJUSTMENT);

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
        <h3>Identidad cromática y familia artística</h3>
        <div className="cw-family-pills" role="group" aria-label="Familias artísticas declarativas">
          {ARTISTIC_FAMILIES.map((fam) => (
            <button
              key={fam.id}
              type="button"
              className="cw-pill-btn"
              aria-pressed={familyOverride === fam.id}
              onClick={() => {
                setFamilyOverride(fam.id);
                onChange({
                  identity: {
                    ...event.identity,
                    ...fam.defaultPalette,
                    typography: fam.typography,
                    composition: fam.composition,
                    coverTreatment: fam.treatment,
                  },
                });
              }}
            >
              <i style={{ backgroundColor: fam.defaultPalette.accentColor }} />
              {fam.label.replace("Identidad ", "")}
            </button>
          ))}
        </div>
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
        <h3>Recursos gráficos y encuadre fotográfico</h3>
        {resources}
        <div className="cw-photo-controls" aria-label="Ajustes de encuadre y contraste">
          <label>
            Encuadre focal
            <select value={adjustment.position} onChange={(e) => setAdjustment((a) => ({ ...a, position: e.target.value }))}>
              <option value="50% 25%">Superior</option>
              <option value="50% 42%">Equilibrado</option>
              <option value="50% 60%">Inferior</option>
              <option value="30% 45%">Izquierda</option>
              <option value="70% 45%">Derecha</option>
            </select>
          </label>
          <label>
            Contraste
            <select value={adjustment.contrast} onChange={(e) => setAdjustment((a) => ({ ...a, contrast: e.target.value as PhotoAdjustment["contrast"] }))}>
              <option value="normal">Natural</option>
              <option value="high">Alto contraste</option>
              <option value="soft">Suave</option>
            </select>
          </label>
          <label>
            Superposición ({Math.round(adjustment.overlay * 100)} %)
            <input type="range" min={15} max={82} value={Math.round(adjustment.overlay * 100)}
              onChange={(e) => setAdjustment((a) => ({ ...a, overlay: Number(e.target.value) / 100 }))} />
          </label>
        </div>
        {(["cover", "banner"] as const).map((kind) => {
          const field = kind === "cover" ? "coverTreatment" : "bannerTreatment";
          return <fieldset className="rc-field-group" key={kind}>
            <legend>{fieldLabels[field]}</legend>
            <div className="rc-option-grid rc-treatments">
              {treatments.map((treatment) => <button key={treatment} type="button"
                aria-pressed={(event.identity?.[field] || "natural") === treatment} onClick={() => setField(field, treatment)}>
                <EventImage kind={kind} family={familyOverride} adjustment={adjustment}
                  event={{ ...event, identity: { ...event.identity, [field]: treatment } }} />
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
      <CommercialIdentity event={event} force familyOverride={familyOverride} adjustment={adjustment} showFormatSwitcher />
    </aside>
  </div>;
}

export function CommercialIdentity({
  event,
  force = false,
  familyOverride,
  adjustment = DEFAULT_PHOTO_ADJUSTMENT,
  showFormatSwitcher = false,
}: {
  event: EventData;
  force?: boolean;
  familyOverride?: ArtisticFamilyId;
  adjustment?: PhotoAdjustment;
  showFormatSwitcher?: boolean;
}) {
  const [format, setFormat] = useState<PreviewFormat>("desktop");
  const meta = event.identity;
  if (!force && !meta && !event.slogan && !event.artDirection) return null;

  const get = (field: EventField, fallback = "") => {
    const value = eventFieldValue(event, field);
    return valid(eventFields[field], value) ? value : fallback;
  };
  const family = resolveArtisticFamily({
    category: event.category,
    name: event.name,
    slogan: get("slogan"),
    artDirection: get("artDirection"),
    description: event.description,
    explicitFamily: familyOverride,
  });

  const primary = get("primaryColor", family.defaultPalette.primaryColor);
  const secondary = get("secondaryColor", family.defaultPalette.secondaryColor);
  const accent = get("accentColor", family.defaultPalette.accentColor);
  const typography = get("typography", family.typography);
  const composition = get("composition", family.composition);
  const title = event.name || "Nombre del evento";
  const slogan = get("slogan");
  const shortDesc = get("shortDescription", event.description);
  const kicker = (event.category || family.label).toUpperCase();

  const visual = {
    "--event-primary": primary,
    "--event-secondary": secondary,
    "--event-accent": accent,
    "--event-ink": accessibleInkOn(primary),
    "--event-banner-ink": accessibleInkOn(secondary),
    "--cw-overlay": String(adjustment.overlay),
    fontFamily: typography + ", sans-serif",
  } as CSSProperties;

  return (
    <div className="cw-preview-shell" data-preview-format={format} data-art-family={family.id} style={visual}>
      {showFormatSwitcher && (
        <div className="cw-format-bar" role="tablist" aria-label="Formato de previsualización">
          {(Object.keys(FORMAT_LABELS) as PreviewFormat[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={format === key}
              className={`cw-format-tab ${format === key ? "is-active" : ""}`}
              onClick={() => setFormat(key)}
            >
              {FORMAT_LABELS[key]}
            </button>
          ))}
        </div>
      )}

      {format === "ticket" ? (
        <article className="cw-ticket-preview" aria-label="Vista previa de boleto digital">
          <div className="cw-ticket-preview__media">
            <EventImage event={event} kind="banner" family={family.id} adjustment={adjustment} />
            <div className="cw-scrim" aria-hidden="true" />
          </div>
          <div className="cw-ticket-preview__body">
            <div className="cw-ticket-preview__top">
              <span className="cw-ticket-preview__brand">aforo</span>
              <span className="cw-ticket-preview__status">Vista previa</span>
            </div>
            <h4>{title}</h4>
            {slogan && <p className="cw-ticket-preview__sub">{slogan}</p>}
            <dl className="cw-ticket-preview__grid">
              <div><dt>FECHA</dt><dd>{event.date || "Por definir"}</dd></div>
              <div><dt>HORA</dt><dd>{event.time || "20:00"}</dd></div>
              <div><dt>RECINTO</dt><dd>{event.place || "Recinto por confirmar"}</dd></div>
              <div><dt>IDENTIDAD</dt><dd>{family.label}</dd></div>
            </dl>
          </div>
          <div className="cw-ticket-preview__perf" aria-hidden="true" />
          <div className="cw-ticket-preview__qr-hint">
            <span className="cw-qr-placeholder" aria-hidden="true" />
            <small>El código QR firmado Ed25519 se genera únicamente al emitir entradas reales.</small>
          </div>
        </article>
      ) : format === "og" ? (
        <article className="cw-og-preview" aria-label="Vista previa Open Graph 1200×630">
          <div className="cw-og-preview__media">
            <EventImage event={event} kind="banner" family={family.id} adjustment={adjustment} />
            <div className="cw-og-preview__scrim" aria-hidden="true" />
            <div className="cw-og-preview__overlay">
              <div className="cw-og-preview__brand">aforo · 1200 × 630</div>
              <span className="cw-og-preview__cat">{kicker}</span>
              <h4>{title}</h4>
              <p>{event.date || "Próximamente"} · {event.place || "Perú"}</p>
            </div>
          </div>
          <div className="cw-og-preview__card-foot">
            <strong>{title} | AFORO</strong>
            <p>{shortDesc || slogan || "Descubre el evento y consigue tus entradas en AFORO."}</p>
            <span>aforo.tech</span>
          </div>
        </article>
      ) : (
        <article
          className={`ai-identity cw-stage-card cw-stage-card--${format}`}
          data-layout={composition}
        >
          <div className="cw-stage-hero" data-treatment={get("bannerTreatment", family.treatment)}>
            <EventImage event={event} kind={format === "card" ? "cover" : "banner"} family={family.id} adjustment={adjustment} />
            <div className="cw-scrim" aria-hidden="true" />
            <span className="cw-stage-badge">{family.label}</span>
          </div>

          <div className="cw-stage-body">
            <h2 className="cw-stage-title">{title}</h2>
            <p className="cw-stage-kicker">{kicker} · DIRECCIÓN CREATIVA</p>
            {slogan && <p className="cw-stage-slogan">{slogan}</p>}
            {shortDesc && format !== "card" && <p className="cw-stage-desc">{shortDesc}</p>}

            <div className="cw-stage-meta-row">
              <div className="cw-swatch-dots" aria-label="Paleta cromática activa">
                {[primary, "#F4F0E8", accent, secondary].map((hex, idx) => (
                  <span key={idx} className="cw-swatch-dot" style={{ backgroundColor: hex }} title={hex} />
                ))}
              </div>
              <span className="cw-typo-pill">
                <strong>T</strong> {typography} · {family.label}
              </span>
            </div>

            {format === "desktop" && (get("photoDirection") || get("artDirection")) && (
              <div className="cw-direction-cards">
                {get("photoDirection") && (
                  <div className="cw-direction-card">
                    <strong>Dirección fotográfica</strong>
                    <p>{get("photoDirection")}</p>
                  </div>
                )}
                {get("artDirection") && (
                  <div className="cw-direction-card">
                    <strong>Identidad visual</strong>
                    <p>{get("artDirection")}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </article>
      )}

      <p className="cw-disclosure">{VISUAL_PROVIDER_CAPABILITY.disclosure}</p>
    </div>
  );
}

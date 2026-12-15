type Rule = {
  type: "string" | "integer" | "number" | "object" | "array";
  minLength?: number; maxLength?: number; pattern?: string; enum?: readonly string[];
  minimum?: number; maximum?: number;
  minItems?: number; maxItems?: number; items?: Rule;
  properties?: Record<string, Rule>; required?: string[]; additionalProperties?: false;
};
const string = (maxLength: number, minLength = 1): Rule => ({ type: "string", minLength, maxLength });
const number = (maximum: number, minimum = 0, integer = true): Rule =>
  ({ type: integer ? "integer" : "number", minimum, maximum });
const choices = (values: readonly string[]): Rule => ({ type: "string", enum: values });
const list = (items: Rule, maxItems: number, minItems = 0): Rule =>
  ({ type: "array", items, minItems, maxItems });
const object = (properties: Record<string, Rule>, required = Object.keys(properties)): Rule =>
  ({ type: "object", properties, required, additionalProperties: false });
export const templatesAI = ["Arena", "Auditorio", "Festival", "Club"] as const;
export const fonts = ["Manrope", "Inter"] as const;
export const layouts = ["editorial", "centrado"] as const;
export const treatments = ["natural", "alto contraste", "monocromo"] as const;
const color: Rule = { type: "string", pattern: "^#[0-9a-fA-F]{6}$" };
export const eventFields = {
  name: string(120), slogan: string(160), description: string(3000), shortDescription: string(320),
  artDirection: string(2000), primaryColor: color, secondaryColor: color, accentColor: color,
  typography: choices(fonts), composition: choices(layouts), photoDirection: string(1200),
  coverTreatment: choices(treatments), bannerTreatment: choices(treatments),
  promotionalCopy: string(1200), commercialStrategy: string(1600),
};
export const eventFieldNames = Object.keys(eventFields) as (keyof typeof eventFields)[];
export const eventSchema = object(eventFields, []);
const brief = object({
  concept: string(1800), category: string(100, 0), location: string(160, 0),
  audience: string(250, 0), capacity: number(100000, 1), style: string(250, 0), preferences: string(1000, 0),
}, ["concept"]);
const venueBrief = object({
  template: choices(templatesAI), capacity: number(100000, 1), dimensions: string(160, 0),
  category: string(120, 0), sectors: string(400, 0), preferences: string(800, 0),
});
export const venueSchema = object({
  template: choices(templatesAI), distribution: string(1200),
  sectors: list(object({ name: string(80), capacity: number(100000, 1), price: number(100000, 0, false), color }), 8, 1),
});
const cents = number(1e12);
const qty = number(1e8);
const salesBrief = object({
  demo: choices(["DEMO"]), revenueCents: cents, paid: qty, reserved: qty, issued: qty, capacity: qty,
  occupancy: number(100, 0, false),
  sectors: list(object({ label: string(200), cents, paid: qty, reserved: qty, capacity: qty }), 24),
  timeline: list(object({ label: {type: "string", pattern: "^(?:[0-9]{4}-[0-9]{2}|[0-9]{2})$"}, cents }), 36),
  methods: list(object({ method: choices(["Tarjeta", "Billetera digital", "Transferencia"]), cents }), 3),
});
const salesSchema = object({
  summary: string(1000), observations: list(string(400), 5), lowPerformance: list(string(400), 5),
  recommendations: list(string(400), 5), alerts: list(string(400), 5), limitations: list(string(400), 5, 1),
});
export const contracts = {
  "/api/ai/events/proposal": { input: brief, output: object(eventFields), instruction: "Propón todos los campos editoriales para el evento." },
  "/api/ai/events/refine": { input: object({ brief, field: choices(eventFieldNames), current: string(3000, 0) }), output: eventSchema, instruction: "Devuelve solo el campo solicitado, mejorando el valor actual." },
  "/api/ai/venues/suggest": { input: venueBrief, output: venueSchema, instruction: "Propón distribución conceptual y sectores. Sus capacidades deben sumar la capacidad solicitada; usa precios orientativos en PEN." },
  "/api/ai/sales/insights": { input: salesBrief, output: salesSchema, instruction: "Interpreta agregados DEMO. Los céntimos son PEN. Distingue reservas, ventas, aforo y asistencia. No extrapoles sin evidencia." },
} as const;
export type Route = keyof typeof contracts;
export type VenueProposal = { template: typeof templatesAI[number]; distribution: string; sectors: { name: string; capacity: number; price: number; color: string }[] };
export type SalesInsight = { summary: string; observations: string[]; lowPerformance: string[]; recommendations: string[]; alerts: string[]; limitations: string[] };
export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function valid(rule: Rule, value: unknown): boolean {
  switch (rule.type) {
    case "string":
      return typeof value === "string" && !/[<>\u0000]/.test(value) &&
        value.trim().length >= (rule.minLength ?? 0) && value.length <= (rule.maxLength ?? 3000) &&
        (!rule.enum || rule.enum.includes(value)) && (!rule.pattern || new RegExp(rule.pattern).test(value));
    case "number":
    case "integer":
      return typeof value === "number" && Number.isFinite(value) &&
        (rule.type !== "integer" || Number.isInteger(value)) &&
        value >= (rule.minimum ?? 0) && value <= (rule.maximum ?? Infinity);
    case "array":
      return Array.isArray(value) && value.length >= (rule.minItems ?? 0) &&
        value.length <= (rule.maxItems ?? Infinity) && value.every((item) => valid(rule.items!, item));
    case "object":
      return isRecord(value) && rule.required!.every((key) => Object.hasOwn(value, key)) &&
        Object.entries(value).every(([key, item]) => Object.hasOwn(rule.properties!, key) && valid(rule.properties![key], item));
  }
}
export function outputFor(route: Route, input: Record<string, unknown>): Rule {
  if (route !== "/api/ai/events/refine") return contracts[route].output;
  const field = input.field as keyof typeof eventFields;
  return object({ [field]: eventFields[field] });
}

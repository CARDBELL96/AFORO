import type { EventData } from "./models";
import { eventFields, eventSchema, valid } from "./aiContracts";


export type EventField = keyof typeof eventFields;
export type EventProposal = Partial<Record<EventField, string>>;
export type EventIdentity = Omit<EventProposal, "name" | "slogan" | "description" | "artDirection">;

export function parseEventProposal(input: unknown): EventProposal | null {
  if (!valid(eventSchema, input)) return null;
  const entries = Object.entries(input as Record<string, string>);
  return entries.length ? Object.fromEntries(entries.map(([key, value]) => [key, value.trim()])) : null;
}

type IdentitySource = Partial<Pick<EventData, "name" | "slogan" | "description" | "artDirection" | "identity">>;
export function eventFieldValue(event: IdentitySource, key: EventField): string {
  switch (key) {
    case "name": case "slogan": case "description": case "artDirection":
      return event[key] ?? "";
    default:
      return event.identity?.[key] ?? "";
  }
}

export function applyReviewedProposal(draft: EventData, input: unknown, approved: readonly EventField[]): EventData {
  const proposal = parseEventProposal(input);
  if (!proposal) return draft;
  const next = { ...draft };
  for (const key of approved) {
    if (!Object.hasOwn(proposal, key)) continue;
    const value = proposal[key];
    if (value === undefined) continue;
    switch (key) {
      case "name": case "slogan": case "description": case "artDirection":
        next[key] = value;
        break;
      default:
        next.identity = { ...next.identity, [key]: value };
    }
  }
  return next;
}

export function validatedEventField(event: IdentitySource, key: EventField, fallback = "") {
  const value = eventFieldValue(event, key);
  return valid(eventFields[key], value) ? value : fallback;
}

export const proposalGroups = [
  { label: "Información comercial", fields: ["name", "slogan", "description", "shortDescription"] },
  { label: "Identidad visual", fields: ["primaryColor", "secondaryColor", "accentColor", "typography", "composition", "artDirection", "photoDirection", "coverTreatment", "bannerTreatment"] },
  { label: "Estrategia comercial", fields: ["promotionalCopy", "commercialStrategy"] },
] as const satisfies readonly { label: string; fields: readonly EventField[] }[];

export const paletteFields = ["primaryColor", "secondaryColor", "accentColor"] as const;

export function acceptEventProposal(
  draft: EventData, proposal: EventProposal, selected: readonly EventField[],
  brief: { location: string; capacity?: number; category: string; concept?: string },
): EventData {
  const entries = selected.filter((key) => valid(eventFields[key], proposal[key]));
  if (!entries.length || entries.length !== selected.length) return draft;
  const values = Object.fromEntries(entries.map((key) => [key, proposal[key]]));
  const next = applyReviewedProposal(draft, values, entries);
  const palette = Object.fromEntries(paletteFields.filter((key) => entries.includes(key)).map((key) => [key, next.identity?.[key]]));
  if (Object.keys(palette).length) next.proposedPalette = { ...draft.proposedPalette, ...palette };
  if (!draft.place.trim() && brief.location.trim()) next.place = brief.location.trim();
  if (!draft.id && !draft.sectors?.length && !draft.venuePlan && !draft.sold &&
      brief.capacity !== undefined && Number.isInteger(brief.capacity) && brief.capacity > 0 && brief.capacity <= 100000) {
    next.capacity = brief.capacity;
  }
  if (!draft.venueNotes && brief.concept?.trim()) next.venueNotes = brief.concept.trim().slice(0, 800);
  if (!draft.category && brief.category.trim()) next.category = brief.category.trim();
  return next;
}

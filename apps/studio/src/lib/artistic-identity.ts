export type ArtisticFamilyId =
  | "urbana"
  | "electronica"
  | "alternativa"
  | "andina"
  | "tropical"
  | "acustica"
  | "cultural"
  | "festival";

export interface ArtisticFamilyPreset {
  id: ArtisticFamilyId;
  label: string;
  tagline: string;
  defaultPalette: { primaryColor: string; secondaryColor: string; accentColor: string };
  typography: "Manrope" | "Inter";
  composition: "editorial" | "centrado";
  treatment: "natural" | "alto contraste" | "monocromo";
  keywords: readonly string[];
}

export interface PhotoAdjustment {
  position: string;
  contrast: "normal" | "high" | "soft";
  overlay: number; // 0.15..0.85
}

export const DEFAULT_PHOTO_ADJUSTMENT: PhotoAdjustment = {
  position: "50% 42%",
  contrast: "normal",
  overlay: 0.48,
};

/** Capacidad real verificada del proveedor actual (gemini-3.1-flash-lite es texto/JSON, no genera imágenes). */
export const VISUAL_PROVIDER_CAPABILITY = {
  providerModel: "gemini-3.1-flash-lite",
  supportsImageGeneration: false as const,
  mode: "declarative-art-direction" as const,
  disclosure:
    "AFORO Intelligence propone dirección artística, paleta, tipografía y encuadre. La imagen final proviene de fotografías autorizadas cargadas por tu organización o de composiciones declarativas seguras.",
};

export const ARTISTIC_FAMILIES: readonly ArtisticFamilyPreset[] = [
  {
    id: "urbana",
    label: "Identidad urbana",
    tagline: "Alto contraste industrial, pulso de barrio y acento intenso.",
    defaultPalette: { primaryColor: "#141519", secondaryColor: "#262830", accentColor: "#FF5538" },
    typography: "Manrope",
    composition: "editorial",
    treatment: "alto contraste",
    keywords: ["urbana", "urbano", "rap", "hip hop", "trap", "freestyle", "improvisacion", "cypher", "rimas"],
  },
  {
    id: "electronica",
    label: "Identidad electrónica",
    tagline: "Geometría espectral nocturna, haces de luz y precisión sonora.",
    defaultPalette: { primaryColor: "#0B061A", secondaryColor: "#241347", accentColor: "#D8F36A" },
    typography: "Inter",
    composition: "centrado",
    treatment: "alto contraste",
    keywords: ["electronica", "techno", "house", "club", "dj", "rave", "synth", "melodic", "experimental"],
  },
  {
    id: "alternativa",
    label: "Identidad alternativa",
    tagline: "Editorial analógico, tensión underground y tipografía expresiva.",
    defaultPalette: { primaryColor: "#161418", secondaryColor: "#2E2532", accentColor: "#FF6B4E" },
    typography: "Manrope",
    composition: "editorial",
    treatment: "monocromo",
    keywords: ["rock", "indie", "alternativa", "alternativo", "punk", "metal", "underground", "post-punk", "guitarras"],
  },
  {
    id: "andina",
    label: "Identidad andina",
    tagline: "Ritmos escalonados textiles, calidez nocturna y raíz contemporánea.",
    defaultPalette: { primaryColor: "#181312", secondaryColor: "#3D2620", accentColor: "#F0C656" },
    typography: "Manrope",
    composition: "editorial",
    treatment: "natural",
    keywords: ["andina", "andino", "folclore", "folklore", "pena", "huayno", "quechua", "ayacucho", "cusco", "qallariy", "awqaq"],
  },
  {
    id: "tropical",
    label: "Identidad tropical",
    tagline: "Ondas rítmicas luminosas, energía festiva y acentos cítricos.",
    defaultPalette: { primaryColor: "#101E22", secondaryColor: "#1B3B40", accentColor: "#FFB703" },
    typography: "Manrope",
    composition: "centrado",
    treatment: "natural",
    keywords: ["cumbia", "chicha", "tropical", "salsa", "fiesta", "baile", "timbal", "verano"],
  },
  {
    id: "acustica",
    label: "Identidad acústica",
    tagline: "Arcos armónicos cálidos, intimidad de auditorio y calma editorial.",
    defaultPalette: { primaryColor: "#1A1715", secondaryColor: "#322A24", accentColor: "#E8C59B" },
    typography: "Inter",
    composition: "editorial",
    treatment: "natural",
    keywords: ["acustica", "acustico", "jazz", "intimo", "auditorio", "madera", "cantautor", "unplugged", "orquesta"],
  },
  {
    id: "cultural",
    label: "Identidad cultural",
    tagline: "Capas escénicas monumentales, claridad institucional y legado vivo.",
    defaultPalette: { primaryColor: "#141821", secondaryColor: "#253147", accentColor: "#F4A261" },
    typography: "Inter",
    composition: "editorial",
    treatment: "natural",
    keywords: ["cultura", "cultural", "carnaval", "teatro", "danza", "expos", "patrimonio", "arte"],
  },
  {
    id: "festival",
    label: "Identidad de festival",
    tagline: "Arquitectura panorámica multiescenario y horizonte vibrante.",
    defaultPalette: { primaryColor: "#11131B", secondaryColor: "#262245", accentColor: "#D8F36A" },
    typography: "Manrope",
    composition: "centrado",
    treatment: "alto contraste",
    keywords: ["festival", "maraton", "escenarios", "lineup", "vertice", "open air", "masivo"],
  },
];

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function resolveArtisticFamily(source: {
  category?: string;
  name?: string;
  slogan?: string;
  artDirection?: string;
  description?: string;
  explicitFamily?: ArtisticFamilyId;
}): ArtisticFamilyPreset {
  if (source.explicitFamily) {
    const found = ARTISTIC_FAMILIES.find((f) => f.id === source.explicitFamily);
    if (found) return found;
  }
  const haystack = normalize(
    [source.category, source.name, source.slogan, source.artDirection, source.description].filter(Boolean).join(" "),
  );
  let best: ArtisticFamilyPreset = ARTISTIC_FAMILIES[2]; // alternativa por defecto
  let bestScore = 0;
  for (const preset of ARTISTIC_FAMILIES) {
    let score = 0;
    for (const kw of preset.keywords) {
      if (haystack.includes(kw)) score += kw.length > 5 ? 3 : 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = preset;
    }
  }
  return best;
}

export function accessibleInkOn(hex: string): "#101114" | "#F4F0E8" {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return "#F4F0E8";
  const rgb = hex
    .slice(1)
    .match(/../g)!
    .map((ch) => {
      const v = parseInt(ch, 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return lum > 0.24 ? "#101114" : "#F4F0E8";
}

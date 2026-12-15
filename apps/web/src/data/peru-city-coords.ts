// Centros urbanos referenciales (lat/lng) de las ciudades del catálogo DEMO peruano.
// IMPORTANTE (Principio IV — Honestidad Técnica): estas coordenadas representan centros urbanos/distritales
// de referencia general para visualización DEMO; NO son ubicaciones exactas de calle de recintos ficticios.

export interface CityReferenceCoord {
  city: string;
  province: string;
  department: string;
  ubigeo: string;
  lat: number;
  lng: number;
  defaultZoom: number;
}

export const PERU_CITY_COORDS: Readonly<Record<string, CityReferenceCoord>> = {
  lima: { city: 'Lima', province: 'Lima', department: 'Lima', ubigeo: '150101', lat: -12.0864, lng: -77.0322, defaultZoom: 12 },
  callao: { city: 'Callao', province: 'Callao', department: 'Callao', ubigeo: '070101', lat: -12.0566, lng: -77.1181, defaultZoom: 13 },
  'la punta': { city: 'La Punta', province: 'Callao', department: 'Callao', ubigeo: '070105', lat: -12.0717, lng: -77.1628, defaultZoom: 14 },
  ayacucho: { city: 'Ayacucho', province: 'Huamanga', department: 'Ayacucho', ubigeo: '050101', lat: -13.1631, lng: -74.2236, defaultZoom: 14 },
  huanta: { city: 'Huanta', province: 'Huanta', department: 'Ayacucho', ubigeo: '050401', lat: -12.9396, lng: -74.2481, defaultZoom: 14 },
  cusco: { city: 'Cusco', province: 'Cusco', department: 'Cusco', ubigeo: '080101', lat: -13.5167, lng: -71.9788, defaultZoom: 14 },
  urubamba: { city: 'Urubamba', province: 'Urubamba', department: 'Cusco', ubigeo: '081301', lat: -13.3042, lng: -72.1167, defaultZoom: 14 },
  arequipa: { city: 'Arequipa', province: 'Arequipa', department: 'Arequipa', ubigeo: '040101', lat: -16.3988, lng: -71.5369, defaultZoom: 13 },
  chivay: { city: 'Chivay', province: 'Caylloma', department: 'Arequipa', ubigeo: '040501', lat: -15.6383, lng: -71.6011, defaultZoom: 14 },
  trujillo: { city: 'Trujillo', province: 'Trujillo', department: 'La Libertad', ubigeo: '130101', lat: -8.1116, lng: -79.0288, defaultZoom: 13 },
  huanchaco: { city: 'Huanchaco', province: 'Trujillo', department: 'La Libertad', ubigeo: '130104', lat: -8.0785, lng: -79.1205, defaultZoom: 14 },
  piura: { city: 'Piura', province: 'Piura', department: 'Piura', ubigeo: '200101', lat: -5.1945, lng: -80.6328, defaultZoom: 13 },
  mancora: { city: 'Máncora', province: 'Talara', department: 'Piura', ubigeo: '200704', lat: -4.1078, lng: -81.0475, defaultZoom: 14 },
  iquitos: { city: 'Iquitos', province: 'Maynas', department: 'Loreto', ubigeo: '160101', lat: -3.7491, lng: -73.2538, defaultZoom: 13 },
  puno: { city: 'Puno', province: 'Puno', department: 'Puno', ubigeo: '210101', lat: -15.8402, lng: -70.0219, defaultZoom: 14 },
  juliaca: { city: 'Juliaca', province: 'San Roman', department: 'Puno', ubigeo: '211101', lat: -15.4997, lng: -70.1333, defaultZoom: 13 },
  ica: { city: 'Ica', province: 'Ica', department: 'Ica', ubigeo: '110101', lat: -14.0678, lng: -75.7286, defaultZoom: 13 },
  paracas: { city: 'Paracas', province: 'Pisco', department: 'Ica', ubigeo: '110505', lat: -13.8359, lng: -76.2508, defaultZoom: 14 },
  'chincha alta': { city: 'Chincha Alta', province: 'Chincha', department: 'Ica', ubigeo: '110201', lat: -13.4098, lng: -76.1323, defaultZoom: 14 },
  chiclayo: { city: 'Chiclayo', province: 'Chiclayo', department: 'Lambayeque', ubigeo: '140101', lat: -6.7714, lng: -79.8409, defaultZoom: 13 },
  pimentel: { city: 'Pimentel', province: 'Chiclayo', department: 'Lambayeque', ubigeo: '140112', lat: -6.8367, lng: -79.9342, defaultZoom: 14 },
  huancayo: { city: 'Huancayo', province: 'Huancayo', department: 'Junín', ubigeo: '120101', lat: -12.0651, lng: -75.2049, defaultZoom: 13 },
  tarma: { city: 'Tarma', province: 'Tarma', department: 'Junín', ubigeo: '120701', lat: -11.4189, lng: -75.6899, defaultZoom: 14 },
  cajamarca: { city: 'Cajamarca', province: 'Cajamarca', department: 'Cajamarca', ubigeo: '060101', lat: -7.1617, lng: -78.5128, defaultZoom: 14 },
  huaraz: { city: 'Huaraz', province: 'Huaraz', department: 'Áncash', ubigeo: '020101', lat: -9.5261, lng: -77.5288, defaultZoom: 14 },
  chimbote: { city: 'Chimbote', province: 'Santa', department: 'Áncash', ubigeo: '021801', lat: -9.0745, lng: -78.5936, defaultZoom: 13 },
  huacho: { city: 'Huacho', province: 'Huaura', department: 'Lima', ubigeo: '150801', lat: -11.1067, lng: -77.605, defaultZoom: 14 },
  lunahuana: { city: 'Lunahuaná', province: 'Cañete', department: 'Lima', ubigeo: '150508', lat: -12.9617, lng: -76.1436, defaultZoom: 14 },
  tarapoto: { city: 'Tarapoto', province: 'San Martin', department: 'San Martín', ubigeo: '220901', lat: -6.4869, lng: -76.3653, defaultZoom: 14 },
  moyobamba: { city: 'Moyobamba', province: 'Moyobamba', department: 'San Martín', ubigeo: '220101', lat: -6.0342, lng: -76.9717, defaultZoom: 14 },
  tacna: { city: 'Tacna', province: 'Tacna', department: 'Tacna', ubigeo: '230101', lat: -18.0146, lng: -70.2536, defaultZoom: 13 },
  huanuco: { city: 'Huánuco', province: 'Huanuco', department: 'Huánuco', ubigeo: '100101', lat: -9.9306, lng: -76.2422, defaultZoom: 14 },
  'tingo maria': { city: 'Tingo María', province: 'Leoncio Prado', department: 'Huánuco', ubigeo: '100601', lat: -9.2953, lng: -75.9975, defaultZoom: 14 },
  pucallpa: { city: 'Pucallpa', province: 'Coronel Portillo', department: 'Ucayali', ubigeo: '250101', lat: -8.3791, lng: -74.5539, defaultZoom: 13 },
  chachapoyas: { city: 'Chachapoyas', province: 'Chachapoyas', department: 'Amazonas', ubigeo: '010101', lat: -6.2317, lng: -77.869, defaultZoom: 14 },
  abancay: { city: 'Abancay', province: 'Abancay', department: 'Apurímac', ubigeo: '030101', lat: -13.6339, lng: -72.8814, defaultZoom: 14 },
  moquegua: { city: 'Moquegua', province: 'Mariscal Nieto', department: 'Moquegua', ubigeo: '180101', lat: -17.1983, lng: -70.9357, defaultZoom: 14 },
  tumbes: { city: 'Tumbes', province: 'Tumbes', department: 'Tumbes', ubigeo: '240101', lat: -3.5669, lng: -80.4515, defaultZoom: 14 },
  huancavelica: { city: 'Huancavelica', province: 'Huancavelica', department: 'Huancavelica', ubigeo: '090101', lat: -12.7862, lng: -74.9764, defaultZoom: 14 },
  oxapampa: { city: 'Oxapampa', province: 'Oxapampa', department: 'Pasco', ubigeo: '190301', lat: -10.5775, lng: -75.4017, defaultZoom: 14 },
  'puerto maldonado': { city: 'Puerto Maldonado', province: 'Tambopata', department: 'Madre de Dios', ubigeo: '170101', lat: -12.5933, lng: -69.1891, defaultZoom: 14 },
};

// Desplazamiento distrital referencial para los 5 distritos DEMO de Lima Metropolitana
const LIMA_DISTRICT_OFFSETS: Readonly<Record<string, { lat: number; lng: number }>> = {
  barranco: { lat: -12.1495, lng: -77.0218 },
  miraflores: { lat: -12.1219, lng: -77.0305 },
  'cercado de lima': { lat: -12.0464, lng: -77.0428 },
  'san miguel': { lat: -12.0772, lng: -77.0928 },
  'santiago de surco': { lat: -12.1416, lng: -76.9918 },
};

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function hashUnit(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export interface ReferentialPinCoords {
  lat: number;
  lng: number;
  verifiedStreet: false;
  precisionLabel: string;
}

export function getCityCenter(city: string): CityReferenceCoord | null {
  return PERU_CITY_COORDS[norm(city)] ?? null;
}

/**
 * Resuelve coordenadas referenciales DEMO para un recinto ficticio en torno al centro urbano/distrital.
 * Nunca se marca como dirección real verificada (`verifiedStreet: false`).
 */
export function resolveReferentialVenueCoords(city: string, district: string, venue: string): ReferentialPinCoords | null {
  const base = getCityCenter(city);
  if (!base) return null;

  const limaDist = norm(city) === 'lima' ? LIMA_DISTRICT_OFFSETS[norm(district)] : undefined;
  const anchorLat = limaDist?.lat ?? base.lat;
  const anchorLng = limaDist?.lng ?? base.lng;

  // Dispersión determinista acotada (~350–900 m alrededor del centro distrital) para separar visualmente marcadores DEMO
  const angle = hashUnit(`${city}::${venue}::a`) * Math.PI * 2;
  const radius = 0.0034 + hashUnit(`${city}::${venue}::r`) * 0.0052;
  return {
    lat: Number((anchorLat + Math.sin(angle) * radius).toFixed(5)),
    lng: Number((anchorLng + Math.cos(angle) * radius).toFixed(5)),
    verifiedStreet: false,
    precisionLabel: limaDist
      ? `Referencia DEMO en ${district}, Lima (sin dirección exacta de calle)`
      : `Referencia DEMO en ${base.city}, Prov. ${base.province} (sin dirección exacta de calle)`,
  };
}

/**
 * Genera enlace de indicaciones externas (mismo contrato que studio/src/venueLibrary.ts#directions)
 * ÚNICAMENTE cuando existen coordenadas verificadas reales.
 */
export function verifiedDirectionsUrl(input: {
  lat?: number;
  lng?: number;
  placeId?: string;
  verifiedStreet: boolean;
}): string | null {
  if (!input.verifiedStreet || input.lat === undefined || input.lng === undefined) return null;
  const query = new URLSearchParams({ api: '1', destination: `${input.lat},${input.lng}` });
  if (input.placeId) query.set('destination_place_id', input.placeId);
  return `https://www.google.com/maps/dir/?${query.toString()}`;
}

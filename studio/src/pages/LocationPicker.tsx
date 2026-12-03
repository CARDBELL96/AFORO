import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import { googleGeography, type FoundPlace, type Position } from "../geography";
import { coordinates, directions, type Location } from "../venueLibrary";

const empty: Location = { name: "", address: "", city: "", country: "", source: "manual" };
// Vite replaces these direct references in production.
const mapsKey = import.meta.env?.VITE_GOOGLE_MAPS_KEY?.trim();
const mapId = import.meta.env?.VITE_GOOGLE_MAPS_MAP_ID?.trim();

function GooglePicker({ position, onPlace }: { position?: Position; onPlace(place: FoundPlace): void }) {
  const search = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const [pin, setPin] = useState<Position>();
  const [error, setError] = useState(false);
  const binding = useRef<Awaited<ReturnType<ReturnType<typeof googleGeography>["mount"]>>>(undefined);
  const current = useRef({ position, onPlace });
  current.current = { position, onPlace };
  useEffect(() => {
    if (!search.current || !map.current || !mapsKey || !mapId) return;
    const searchHost = document.createElement("div");
    const mapHost = document.createElement("div");
    mapHost.className = "geo-map-surface";
    search.current.append(searchHost);
    map.current.append(mapHost);
    let alive = true;
    const onError = () => { if (alive) setError(true); };
    void googleGeography(mapsKey, mapId).mount({
      search: searchHost, map: mapHost, start: current.current.position,
      onPlace(place) { if (alive) { setPin(place.position); current.current.onPlace(place); } },
      onPin(position) { if (alive) setPin(position); }, onError,
    }).then((result) => {
      if (alive) binding.current = result;
      else result.dispose();
    }).catch(onError);
    return () => { alive = false; binding.current?.dispose(); binding.current = undefined; searchHost.remove(); mapHost.remove(); };
  }, []);
  useEffect(() => {
    if (position) binding.current?.setPin(position);
  }, [position?.lat, position?.lng]);
  return <div className="geo-provider">
    <p>Busca por nombre o dirección en Google Places</p>
    <div ref={search} />
    <div className="geo-map" ref={map} aria-label="Mapa interactivo de Google" />
    {pin && <p>Marcador de consulta: {pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}</p>}
    {error && <p role="status">Google Maps o Places no está disponible. Puedes confirmar un registro manual.</p>}
  </div>;
}

export function LocationPicker({ initial, onConfirm, library = false }: {
  initial?: Location; onConfirm(value: Location): void; library?: boolean;
}) {
  const [form, setForm] = useState(initial ?? empty);
  const [lat, setLat] = useState(initial?.latitude?.toString() ?? "");
  const [lng, setLng] = useState(initial?.longitude?.toString() ?? "");
  const [found, setFound] = useState<FoundPlace>();
  const [showMap, setShowMap] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(initial);
  const [placeId, setPlaceId] = useState(initial?.placeId);
  const pair = coordinates(lat, lng);
  const position = pair?.latitude !== undefined && pair.longitude !== undefined ? { lat: pair.latitude, lng: pair.longitude } : undefined;
  const confirm = () => {
    const fields = { name: form.name.trim(), address: form.address.trim(), city: form.city.trim(), country: form.country.trim() };
    if (Object.values(fields).some((value) => !value) || !pair) {
      setError("Completa nombre, dirección, ciudad y país. Si indicas coordenadas, introduce ambos valores dentro del rango.");
      return;
    }
    setError("");
    const value: Location = { ...fields, ...pair, ...(placeId ? { placeId } : {}), source: placeId ? "google" : "manual" };
    setConfirmed(value);
    onConfirm(value);
  };
  return <section className="geo-picker" aria-label="Registro geográfico">
    <div className="geo-fields beta-fields">
      <p>Registra los datos propios del recinto y confirma la ubicación.</p>
      {([["name", "Nombre del recinto"], ["address", "Dirección"], ["city", "Ciudad"], ["country", "País"]] as const)
        .map(([key, label]) => <label key={key}>{label}<input maxLength={key === "address" ? 240 : 120}
          value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>)}
      <div className="geo-coordinates">
        <label>Latitud<input inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
        <label>Longitud<input inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} /></label>
      </div>
      {placeId && <p>Referencia vinculada a Google Places <button type="button" className="text-button" onClick={() => setPlaceId(undefined)}>Desvincular</button></p>}
      <button type="button" className="primary" onClick={confirm}>{library ? "Confirmar ficha geográfica" : "Confirmar ubicación"}</button>
      {error && <p role="alert">{error}</p>}
      {confirmed?.name && <small>Se guardará la última ficha confirmada. Confirma de nuevo si editas los datos.</small>}
    </div>
    <div className="geo-side">
      {mapsKey && mapId ? (showMap ? <GooglePicker position={position} onPlace={setFound} /> :
        <button type="button" className="secondary" onClick={() => setShowMap(true)}>Abrir mapa y buscador de Google</button>) :
        <div className="geo-offline"><MapPin aria-hidden="true" /><strong>Registro manual</strong><p>Google Maps Platform pendiente de configuración.</p></div>}
      {found && <div className="geo-found">
        <strong>{found.name}</strong><p>{found.address} · {found.city} · {found.country}</p>
        <p>Consulta de Google Maps. Puedes conservar el identificador y registrar tus propios datos por separado.</p>
        <button type="button" className="secondary" onClick={() => setPlaceId(found.placeId)}>Vincular Place ID</button>
      </div>}
    </div>
  </section>;
}

export function LocationSummary({ location }: { location: Location }) {
  return <section className="geo-summary">
    <strong><MapPin size={16} aria-hidden="true" /> {location.name}</strong>
    <p>{[location.address, location.city, location.country].filter(Boolean).join(" · ")}</p>
    {location.latitude !== undefined && location.longitude !== undefined && <small>Coordenadas registradas: {location.latitude}, {location.longitude}</small>}
    <small>{location.source === "google" && location.placeId
      ? "Google Places vinculado · ficha confirmada por la organización"
      : "Ubicación manual confirmada por la organización"}</small>
    <a href={directions(location)} target="_blank" rel="noopener noreferrer"><Navigation size={15} aria-hidden="true" /> Cómo llegar</a>
  </section>;
}

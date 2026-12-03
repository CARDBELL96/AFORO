export type Position = { lat: number; lng: number };
export type FoundPlace = {
  placeId: string; name: string; address: string; city: string; country: string; position: Position;
};
type Listener = { remove(): void };
type MapObject = {
  setCenter(position: Position): void; setZoom(zoom: number): void;
  addListener(event: string, action: (event: {latLng?: {toJSON(): Position}}) => void): Listener;
};
type Marker = { position: Position; map: MapObject | null; addListener(event: string, action: () => void): Listener };
type Place = {
  id: string; displayName?: string; formattedAddress?: string; location?: { toJSON(): Position };
  addressComponents?: { types: string[]; longText: string }[];
  fetchFields(input: { fields: string[] }): Promise<unknown>;
};
type Google = { maps: { importLibrary(name: string): Promise<unknown> } };
type GoogleWindow = Window & { google?: Google };
export interface GeographyProvider {
  mount(input: {
    search: HTMLElement; map: HTMLElement; start?: Position;
    onPlace(place: FoundPlace): void; onPin(pin: Position): void; onError(): void;
  }): Promise<{ dispose(): void; setPin(pin: Position): void }>;
}

let loading: Promise<Google> | undefined;
function load(key: string): Promise<Google> {
  if ((window as GoogleWindow).google?.maps?.importLibrary) return Promise.resolve((window as GoogleWindow).google!);
  loading ??= new Promise<Google>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({ key, v: "weekly", loading: "async", language: "es" });
    script.async = true;
    script.onload = () => {
      const google = (window as GoogleWindow).google;
      if (google?.maps?.importLibrary) resolve(google);
      else reject(new Error("maps_unavailable"));
    };
    script.onerror = () => { script.remove(); reject(new Error("maps_unavailable")); };
    document.head.append(script);
  }).catch((error) => { loading = undefined; throw error; });
  return loading;
}

export function googleGeography(key: string, mapId: string): GeographyProvider {
  return {
    async mount(input) {
      const google = await load(key);
      const [maps, markers, places] = await Promise.all(["maps", "marker", "places"].map((name) => google.maps.importLibrary(name)));
      const { Map } = maps as { Map: new (element: HTMLElement, options: object) => MapObject };
      const { AdvancedMarkerElement } = markers as { AdvancedMarkerElement: new (options: object) => Marker };
      const { PlaceAutocompleteElement } = places as { PlaceAutocompleteElement: new (options: object) => HTMLElement };
      const start = input.start ?? { lat: -13.1631, lng: -74.224 };
      const map = new Map(input.map, { center: start, zoom: input.start ? 16 : 10, mapId });
      const marker = new AdvancedMarkerElement({ map: input.start ? map : null, position: start, gmpDraggable: true });
      const autocomplete = new PlaceAutocompleteElement({ includedPrimaryTypes: ["establishment"] });
      input.search.append(autocomplete);
      let disposed = false;
      let request = 0;
      const setPin = (pin: Position) => {
        marker.position = pin; marker.map = map;
        map.setCenter(pin); map.setZoom(16);
      };
      const select = async (event: Event) => {
        const current = ++request;
        try {
          const place = (event as Event & { placePrediction: { toPlace(): Place } }).placePrediction.toPlace();
          await place.fetchFields({ fields: ["id", "displayName", "formattedAddress", "location", "addressComponents"] });
          if (disposed || current !== request || !place.location || !place.id) return;
          const position = place.location.toJSON();
          const part = (type: string) => place.addressComponents?.find((entry) => entry.types.includes(type))?.longText ?? "";
          setPin(position);
          input.onPlace({ placeId: place.id, name: place.displayName ?? "", address: place.formattedAddress ?? "",
            city: part("locality") || part("administrative_area_level_2"), country: part("country"), position });
        } catch { if (!disposed && request === current) input.onError(); }
      };
      const fail = () => input.onError();
      autocomplete.addEventListener("gmp-select", select);
      autocomplete.addEventListener("gmp-error", fail);
      const click = map.addListener("click", (event) => {
        if (event.latLng) {
          marker.position = event.latLng.toJSON();
          marker.map = map;
          input.onPin(marker.position);
        }
      });
      const drag = marker.addListener("dragend", () => input.onPin(marker.position));
      return { setPin, dispose() {
        disposed = true; click.remove(); drag.remove(); marker.map = null;
        autocomplete.removeEventListener("gmp-select", select); autocomplete.removeEventListener("gmp-error", fail);
        autocomplete.remove(); input.map.replaceChildren();
      } };
    },
  };
}

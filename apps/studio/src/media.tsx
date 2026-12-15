import type { CSSProperties } from "react";
import { validatedEventField } from "./eventProposal";
import { useRef, useContext, useEffect, useState } from "react";
import { api, StudioOrganization } from "./core";
import { initialEvents } from "./data";
import type { EventData } from "./models";
import {
  resolveArtisticFamily,
  type ArtisticFamilyId,
  type PhotoAdjustment,
} from "./lib/artistic-identity";
export type ImageKind = "cover" | "banner" | "thumbnail" | "venue";
export const imageKinds: Record<ImageKind, string> = {
  cover: "Portada vertical",
  banner: "Banner panorámico",
  thumbnail: "Miniatura administrativa",
  venue: "Fotografía del recinto",
};
type ImageEvent = Pick<EventData, "images" | "identity"> &
  Partial<Pick<EventData, "id" | "theme" | "name" | "category" | "slogan" | "artDirection" | "description">>;
export function demoImage(event: ImageEvent, kind: ImageKind) {
  return (
    "/media/" +
    (kind === "venue"
      ? "venue"
      : kind === "banner" && event.theme === "vertice"
        ? "festival-wide"
        : ["vertice", "ritmo", "indie", "electro"].includes(event.theme ?? "")
          ? event.theme
          : "vertice") +
    ".jpg"
  );
}
async function database() {
  return await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("aforo-visual-media", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("images");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function imageRecord(
  key: string,
  blob?: Blob,
): Promise<Blob | undefined> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("images", blob ? "readwrite" : "readonly");
      const store = tx.objectStore("images");
      const req = blob ? store.put(blob, key) : store.get(key);
      tx.oncomplete = () => resolve(blob ? undefined : req.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function uploadImage(file: File, organizationId?:string) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw Error("Usa JPG, PNG o WebP de hasta 5 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw Error("El archivo no contiene una imagen válida.");
  }
  try {
    if (bitmap.width < 160 || bitmap.height < 160)
      throw Error("La imagen debe medir al menos 160 × 160 píxeles.");
    if (organizationId) {
      if (file.size > 2097152) throw Error("El espacio conectado admite imágenes de hasta 2 MiB.");
      const content=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror=()=>reject(new Error("No se pudo leer la imagen."));
        reader.readAsDataURL(file);
      });
      return (await api<{id:string}>("/studio/media",{organizationId,type:file.type,content})).id;
    }
    const key = crypto.randomUUID();
    await imageRecord(key, file);
    return key;
  } finally {
    bitmap.close();
  }
}
// La referencia del contexto vive solo mientras está abierto el espacio autenticado.
const privateImages = new WeakMap<object, Map<string, Promise<Blob>>>();
function readMedia(org: { id:string }, id:string) {
  const cache = privateImages.get(org) ?? new Map<string, Promise<Blob>>();
  privateImages.set(org, cache);
  const existing = cache.get(id);
  if (existing) return existing;
  const request = api<{type:string;content:string}>("/studio/media/read",{organizationId:org.id,id})
    .then(image=>new Blob([Uint8Array.from(atob(image.content),byte=>byte.charCodeAt(0))],{type:image.type}))
    .catch(error=>{cache.delete(id);throw error});
  if (cache.size >= 32) cache.delete(cache.keys().next().value!);
  cache.set(id, request);
  return request;
}
function mediaKey(event:ImageEvent,kind:ImageKind) {
  return kind === "thumbnail"
    ? event.images?.thumbnail || event.images?.cover || event.images?.banner
    : kind === "cover" ? event.images?.cover || event.images?.banner || event.images?.thumbnail
    : event.images?.[kind];
}
export function useEventImage(event: ImageEvent, kind: ImageKind, enabled=true) {
  const organization=useContext(StudioOrganization);
  const key=mediaKey(event,kind);
  const [failed,setFailed]=useState<string>();
  const [source, setSource] = useState<{ key: string; url: string }>();
  useEffect(() => {
    if (!key || !enabled) return;
    let active = true;
    let url: string | undefined;
    const load=organization ? readMedia(organization,key) : imageRecord(key);
    void load
      .then((blob) => {
        if (active && !blob) setFailed(key);
        if (active && blob) {
          url = URL.createObjectURL(blob);
          setSource({ key, url });
        }
      })
      .catch(() => {if(active)setFailed(key)});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key,organization,enabled]);
  return source && source.key === key ? source.url : key && key!==failed ? "" : demoImage(event, kind);
}
export function VenuePhoto({ photo }: { photo: string }) {
  return <EventImage event={{ images: { venue: photo } }} kind="venue" alt="Fotografía propia del recinto" />;
}
function DeclarativeArtwork({
  family,
  kind,
}: {
  family: ArtisticFamilyId;
  kind: ImageKind;
}) {
  const isBanner = kind === "banner";
  switch (family) {
    case "urbana":
      return (
        <>
          <polygon points={isBanner ? "0,130 120,0 240,0 140,130" : "0,130 95,0 215,0 120,130"} fill="var(--graphic-secondary)" opacity="0.88" />
          <rect x="20" y="24" width={isBanner ? "116" : "76"} height="5" rx="2.5" fill="var(--graphic-accent)" />
          <rect x="20" y="36" width={isBanner ? "74" : "52"} height="3" rx="1.5" fill="var(--graphic-accent)" opacity="0.6" />
          <path d="M180 120L248 20M204 120L272 20M228 120L296 20" stroke="var(--graphic-accent)" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
        </>
      );
    case "electronica":
      return (
        <>
          <ellipse cx={isBanner ? "230" : "160"} cy="65" rx="115" ry="52" fill="var(--graphic-secondary)" opacity="0.75" />
          <g stroke="var(--graphic-accent)" strokeOpacity="0.45" strokeWidth="1">
            {[20, 44, 68, 92, 116].map((y) => (
              <line key={y} x1="0" y1={y} x2="320" y2={y} />
            ))}
          </g>
          <path d="M0 98Q80 28 160 66T320 34" fill="none" stroke="var(--graphic-accent)" strokeWidth="2.6" />
          <circle cx={isBanner ? "230" : "160"} cy="65" r="18" fill="var(--graphic-accent)" opacity="0.22" />
        </>
      );
    case "andina":
      return (
        <>
          <path d="M0 130V92H44V74H88V56H132V74H176V56H220V74H264V92H320V130Z" fill="var(--graphic-secondary)" opacity="0.92" />
          <path d="M0 84H44V66H88V48H132V66H176V48H220V66H264V84H320" fill="none" stroke="var(--graphic-accent)" strokeWidth="2.2" />
          <polygon points="160,18 174,32 160,46 146,32" fill="var(--graphic-accent)" opacity="0.88" />
        </>
      );
    case "tropical":
      return (
        <>
          <circle cx={isBanner ? "260" : "220"} cy="34" r="56" fill="var(--graphic-secondary)" opacity="0.9" />
          <path d="M0 82C55 52 105 112 160 82C215 52 265 112 320 82V130H0Z" fill="var(--graphic-secondary)" opacity="0.85" />
          <path d="M0 72C55 42 105 102 160 72C215 42 265 102 320 72" fill="none" stroke="var(--graphic-accent)" strokeWidth="3" />
          <path d="M0 92C55 62 105 122 160 92C215 62 265 122 320 92" fill="none" stroke="var(--graphic-accent)" strokeWidth="1.4" opacity="0.65" />
        </>
      );
    case "acustica":
      return (
        <>
          <path d="M-20 130A150 150 0 0 1 280 130Z" fill="var(--graphic-secondary)" opacity="0.72" />
          {[42, 68, 94, 120].map((r) => (
            <path key={r} d={`M${160 - r} 130A${r} ${r} 0 0 1 ${160 + r} 130`} fill="none" stroke="var(--graphic-accent)" strokeWidth="1.4" opacity="0.62" />
          ))}
        </>
      );
    case "cultural":
      return (
        <>
          <rect x="0" y="0" width="110" height="130" fill="var(--graphic-secondary)" opacity="0.85" />
          <rect x="122" y="16" width="178" height="98" rx="12" fill="none" stroke="var(--graphic-accent)" strokeWidth="1.8" opacity="0.78" />
          <circle cx="55" cy="65" r="24" fill="var(--graphic-accent)" opacity="0.88" />
        </>
      );
    case "festival":
      return (
        <>
          <path d="M0 130L85 38L160 92L245 24L320 130Z" fill="var(--graphic-secondary)" opacity="0.9" />
          <path d="M36 130L100 18M160 130L160 12M284 130L220 18" stroke="var(--graphic-accent)" strokeWidth="1.8" opacity="0.65" />
          <rect x="0" y="114" width="320" height="16" fill="var(--graphic-accent)" opacity="0.2" />
        </>
      );
    case "alternativa":
    default:
      return (
        <>
          <path d="M0 130V64L128 0H244L68 130Z" fill="var(--graphic-secondary)" opacity="0.9" />
          <rect x="206" y="22" width="84" height="84" rx="10" fill="none" stroke="var(--graphic-accent)" strokeWidth="2" opacity="0.8" />
          <line x1="206" y1="106" x2="290" y2="22" stroke="var(--graphic-accent)" strokeWidth="1.6" opacity="0.6" />
          <circle cx="248" cy="64" r="16" fill="var(--graphic-accent)" opacity="0.28" />
        </>
      );
  }
}

export function EventImage({
  event,
  kind,
  className,
  alt,
  eager = false,
  family,
  adjustment,
}: {
  event: ImageEvent;
  kind: ImageKind;
  className?: string;
  alt?: string;
  eager?: boolean;
  family?: ArtisticFamilyId;
  adjustment?: PhotoAdjustment;
}) {
  const placeholder=useRef<SVGSVGElement>(null);
  const [visible,setVisible]=useState(eager || typeof IntersectionObserver==="undefined");
  useEffect(()=>{
    if (visible || !placeholder.current) return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect()}
    },{rootMargin:"240px"});
    observer.observe(placeholder.current);
    return ()=>observer.disconnect();
  },[visible]);
  const src = useEventImage(event, kind, visible || eager);
  const [decoded, setDecoded] = useState("");
  const demo = initialEvents.some((original) => original.id === event.id);
  const treatment = kind === "cover" || kind === "banner"
    ? validatedEventField(event, kind === "cover" ? "coverTreatment" : "bannerTreatment") : undefined;
  const resolvedFamily = resolveArtisticFamily({
    category: event.category,
    name: event.name,
    slogan: event.slogan,
    artDirection: event.artDirection,
    description: event.description,
    explicitFamily: family,
  });

  if (!src) return <svg ref={placeholder} className="studio-media-el is-loaded" viewBox="0 0 320 130"
    aria-label="Cargando fotografía" role="img" preserveAspectRatio="none">
    <rect width="320" height="130" fill="var(--raised)"/>
  </svg>;
  if (!demo && !src.startsWith("blob:")) {
    const style = {
      "--graphic-base": validatedEventField(event, "primaryColor", resolvedFamily.defaultPalette.primaryColor),
      "--graphic-secondary": validatedEventField(event, "secondaryColor", resolvedFamily.defaultPalette.secondaryColor),
      "--graphic-accent": validatedEventField(event, "accentColor", resolvedFamily.defaultPalette.accentColor),
    } as CSSProperties;
    return <svg ref={placeholder} className={(className ? className + " " : "") + "rc-graphic studio-media-el is-loaded"} style={style} data-kind={kind}
      data-art-family={resolvedFamily.id}
      data-event-treatment={treatment} viewBox="0 0 320 130" preserveAspectRatio="xMidYMid slice"
      role="img" aria-label={kind === "venue" ? "Sin fotografía del recinto" : `Composición ${resolvedFamily.label}`}>
      <rect width="320" height="130" fill="var(--graphic-base)" />
      {kind !== "venue" && <DeclarativeArtwork family={resolvedFamily.id} kind={kind} />}
    </svg>;
  }
  const imgStyle: CSSProperties | undefined = adjustment
    ? {
        objectPosition: adjustment.position,
        filter:
          adjustment.contrast === "high"
            ? "contrast(1.18) saturate(1.06)"
            : adjustment.contrast === "soft"
              ? "contrast(0.92) brightness(0.98)"
              : undefined,
      }
    : undefined;
  return (
    <img
      className={(className ? className + " " : "") + "studio-media-el" + (decoded === src ? " is-loaded" : "")}
      data-event-treatment={kind === "cover" || kind === "banner"
        ? validatedEventField(event, kind === "cover" ? "coverTreatment" : "bannerTreatment") : undefined}
      style={imgStyle}
      src={src}
      alt={alt ?? (kind === "venue" ? (src.startsWith("blob:") ? "Fotografía del recinto" : "Recinto de demostración") : "")}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      width={kind === "thumbnail" ? 88 : 640}
      height={kind === "thumbnail" ? 88 : 400}
      fetchPriority={eager ? "high" : "auto"}
      onLoad={({currentTarget: image}) => {
        void image.decode().catch(() => undefined).then(() => {
          if (image.isConnected && image.currentSrc === new URL(src,document.baseURI).href) setDecoded(src);
        });
      }}
    />
  );
}

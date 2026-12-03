import type { CSSProperties } from "react";
import { validatedEventField } from "./eventProposal";
import { useContext, useEffect, useState } from "react";
import { api, StudioOrganization } from "./core";
import { initialEvents } from "./data";
import type { EventData } from "./models";
export type ImageKind = "cover" | "banner" | "thumbnail" | "venue";
export const imageKinds: Record<ImageKind, string> = {
  cover: "Portada vertical",
  banner: "Banner panorámico",
  thumbnail: "Miniatura administrativa",
  venue: "Fotografía del recinto",
};
type ImageEvent = Pick<EventData, "images" | "identity"> & Partial<Pick<EventData, "id" | "theme">>;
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
export function useEventImage(event: ImageEvent, kind: ImageKind) {
  const organization=useContext(StudioOrganization);
  const key = event.images?.[kind];
  const [source, setSource] = useState<{ key: string; url: string }>();
  useEffect(() => {
    if (!key) return;
    let active = true;
    let url: string | undefined;
    const load=organization ? api<{type:string;content:string}>("/studio/media/read",{organizationId:organization.id,id:key})
      .then(image=>new Blob([Uint8Array.from(atob(image.content),byte=>byte.charCodeAt(0))],{type:image.type}))
      : imageRecord(key);
    void load
      .then((blob) => {
        if (active && blob) {
          url = URL.createObjectURL(blob);
          setSource({ key, url });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key,organization]);
  return source && source.key === key ? source.url : demoImage(event, kind);
}
export function VenuePhoto({ photo }: { photo: string }) {
  return <EventImage event={{ images: { venue: photo } }} kind="venue" alt="Fotografía propia del recinto" />;
}
export function EventImage({
  event,
  kind,
  className,
  alt,
}: {
  event: ImageEvent;
  kind: ImageKind;
  className?: string;
  alt?: string;
}) {
  const src = useEventImage(event, kind);
  const demo = initialEvents.some((original) => original.id === event.id);
  const treatment = kind === "cover" || kind === "banner"
    ? validatedEventField(event, kind === "cover" ? "coverTreatment" : "bannerTreatment") : undefined;
  if (!demo && !src.startsWith("blob:")) {
    const style = {
      "--graphic-base": validatedEventField(event, "primaryColor", "#18181f"),
      "--graphic-secondary": validatedEventField(event, "secondaryColor", "#383049"),
      "--graphic-accent": validatedEventField(event, "accentColor", "#ff795f"),
    } as CSSProperties;
    return <svg className={(className ?? "") + " rc-graphic"} style={style} data-kind={kind}
      data-event-treatment={treatment} viewBox="0 0 320 130" preserveAspectRatio="xMidYMid slice"
      role="img" aria-label={kind === "venue" ? "Sin fotografía del recinto" : "Composición gráfica del evento"}>
      <rect width="320" height="130" fill="var(--graphic-base)" />
      {kind !== "venue" && event.identity?.composition === "centrado" && <>
        <circle cx="160" cy="65" r="62" fill="var(--graphic-secondary)" />
        {[14, 27, 40, 53, 66].map((r) => <circle key={r} cx="160" cy="65" r={r} fill="none" stroke="var(--graphic-accent)" strokeWidth="1" />)}
        <path d="M0 65H94M226 65H320" stroke="var(--graphic-accent)" />
      </>}
      {kind !== "venue" && event.identity?.composition !== "centrado" && <>
        <path d="M0 130V75L115 0H250L55 130Z" fill="var(--graphic-secondary)" />
        <circle cx="233" cy="57" r="42" fill="none" stroke="var(--graphic-accent)" strokeWidth="1" />
        <circle cx="233" cy="57" r="33" fill="none" stroke="var(--graphic-accent)" strokeWidth="1" />
        <path d="M0 102H112L143 74H320M0 114H123L157 85H320" fill="none" stroke="var(--graphic-accent)" strokeWidth="1" />
      </>}
    </svg>;
  }
  return (
    <img
      className={className}
      data-event-treatment={kind === "cover" || kind === "banner"
        ? validatedEventField(event, kind === "cover" ? "coverTreatment" : "bannerTreatment") : undefined}
      src={src}
      alt={alt ?? (kind === "venue" ? (src.startsWith("blob:") ? "Fotografía del recinto" : "Recinto de demostración") : "")}
      decoding="async"
    />
  );
}

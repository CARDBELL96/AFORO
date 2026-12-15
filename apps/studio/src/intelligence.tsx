import { useContext, useEffect, useRef, useState } from "react";
import { StudioOrganization } from "./core";
import { useMotionSurface } from "./lib/motion";
import type { Route } from "./aiContracts";

const errors: Record<string, string> = {
  not_configured: "IA pendiente de configuración. Revisa AI-SETUP.md.",
  provider_auth: "Gemini rechazó la credencial.",
  provider_model: "Revisa la disponibilidad del modelo y su soporte de JSON estructurado.",
  provider_quota: "Cuota de Gemini agotada. Revisa tu plan antes de reintentar.",
  local_limit: "Límite local alcanzado. Espera antes de reintentar.",
  invalid_response: "El proveedor devolvió una propuesta fuera del contrato. Puedes reintentar.",
  forbidden_origin: "Origen no autorizado para AFORO Intelligence.",
  origin_not_allowed: "Origen no autorizado para AFORO Intelligence.",
  body_too_large: "La solicitud supera el límite local. Acorta la descripción o los detalles.",
  provider_unavailable: "Gemini no está disponible temporalmente. Puedes reintentar.",
  invalid_input: "Revisa los campos y límites de la solicitud.",
  unsupported_media_type: "Formato de solicitud no soportado.",
  timeout: "La solicitud agotó el tiempo de espera. Puedes reintentar.",
};

export type IntelligencePhase =
  | "checking"
  | "not_configured"
  | "unavailable"
  | "ready"
  | "busy"
  | "cancelled"
  | "error";

const checks = new WeakMap<object,{until:number;result:Promise<string>}>();
function providerMode(org?: {id:string}) {
  const cached = org && checks.get(org);
  if (cached && cached.until>Date.now()) return cached.result;
  const result = fetch(org ? "/api/v1/studio/ai/status" : "/api/ai/status", org ? {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({organizationId:org.id})
  } : {}).then(async response=>{
    if (!response.ok) throw Error();
    return (await response.json()).mode as string;
  }).catch(error=>{if(org) checks.delete(org);throw error});
  if (org) checks.set(org,{until:Date.now()+30000,result});
  return result;
}
export function useIntelligence() {
  const organization = useContext(StudioOrganization);
  const [mode, setMode] = useState("checking");
  const [failed, setFailed] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const status = new AbortController();
    providerMode(organization).then(mode=>{if (!status.signal.aborted) setMode(mode)})
      .catch(() => { if (!status.signal.aborted) setMode("unavailable"); });
    return () => { status.abort(); active.current?.abort(); };
  }, [organization]);

  const request = async <T,>(route: Route, data: unknown): Promise<T | undefined> => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setFailed(false);
    setCancelled(false);
    setMessage("Generando propuesta…");
    try {
      const requestBody = { version: 1, data };
      const response = await fetch(organization ? "/api/v1/studio" + route.slice(4) : route, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(organization ? {organizationId:organization.id,request:requestBody} : requestBody), signal: controller.signal,
      });
      let payload: Record<string, unknown> | undefined;
      try { payload = await response.json(); } catch { payload = undefined; }
      if (!response.ok) {
        const rawCode = organization
          ? (payload?.error as { code?: unknown } | undefined)?.code
          : payload?.error;
        const normalized = typeof rawCode === "string" ? rawCode.toLowerCase() : "provider_unavailable";
        throw new Error(normalized);
      }
      if (!payload || payload.version !== 1 || !["generative", "test"].includes(String(payload.mode))) throw new Error("invalid_response");
      if (controller.signal.aborted) return;
      setMessage(payload.mode === "test" ? "Resultado del proveedor de pruebas." : "Generado con Gemini. Revisa el resultado.");
      return payload.data as T;
    } catch (error) {
      const wasCancelled = controller.signal.aborted;
      setCancelled(wasCancelled);
      setFailed(!wasCancelled);
      const code = error instanceof Error ? error.message.toLowerCase() : "";
      setMessage(wasCancelled ? "Solicitud cancelada." :
        Object.hasOwn(errors, code) ? errors[code] : "IA temporalmente indisponible. Puedes reintentar.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  };
  const phase: IntelligencePhase = busy
    ? "busy"
    : cancelled
      ? "cancelled"
      : failed
        ? "error"
        : mode === "checking"
          ? "checking"
          : mode === "not_configured"
            ? "not_configured"
            : mode === "unavailable"
              ? "unavailable"
              : "ready";
  return { mode, phase, busy, failed, cancelled, message, request, cancel: () => active.current?.abort() };
}

export function IntelligenceStatus({ ai }: { ai: ReturnType<typeof useIntelligence> }) {
  const surface = useMotionSurface();
  return <div ref={surface} className="ai-status" data-ai-state={ai.phase} aria-busy={ai.busy}>
    <p role="status">
      {ai.busy && <span className="ai-pulse-dot" aria-hidden="true" />}
      {ai.message || ({
        checking: "Comprobando configuración…",
        not_configured: "IA pendiente de configuración.",
        unavailable: "Servicio de IA temporalmente indisponible.",
        generative: "Gemini configurado.",
        test: "Proveedor de pruebas.",
      } as Record<string, string>)[ai.mode]}
    </p>
    {ai.busy && <button type="button" className="secondary" onClick={ai.cancel}>Cancelar solicitud</button>}
  </div>;
}

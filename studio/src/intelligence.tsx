import { useContext, useEffect, useRef, useState } from "react";
import { StudioOrganization } from "./core";
import type { Route } from "./aiContracts";

const errors: Record<string, string> = {
  not_configured: "IA pendiente de configuración. Revisa AI-SETUP.md.",
  provider_auth: "Gemini rechazó la credencial.",
  provider_model: "Revisa la disponibilidad del modelo y su soporte de JSON estructurado.",
  provider_quota: "Cuota de Gemini agotada. Revisa tu plan antes de reintentar.",
  local_limit: "Límite local alcanzado. Espera antes de reintentar.",
  invalid_response: "El proveedor devolvió una propuesta fuera del contrato. Puedes reintentar.",
  forbidden_origin: "Abre AFORO Studio desde la dirección local que muestra Vite.",
  body_too_large: "La solicitud supera el límite local. Acorta la descripción o los detalles.",
  provider_unavailable: "Gemini no está disponible temporalmente. Puedes reintentar.",
  invalid_input: "Revisa los campos y límites de la solicitud.",
  timeout: "La solicitud agotó el tiempo de espera. Puedes reintentar.",
};

export function useIntelligence() {
  const organization = useContext(StudioOrganization);
  const [mode, setMode] = useState("checking");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const status = new AbortController();
    fetch(organization ? "/api/v1/studio/ai/status" : "/api/ai/status", organization ? {
      method:"POST", headers:{"Content-Type":"application/json"}, signal:status.signal,
      body:JSON.stringify({organizationId:organization.id}),
    } : { signal: status.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!status.signal.aborted) setMode(data.mode);
      })
      .catch(() => { if (!status.signal.aborted) setMode("unavailable"); });
    return () => { status.abort(); active.current?.abort(); };
  }, [organization]);

  const request = async <T,>(route: Route, data: unknown): Promise<T | undefined> => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setFailed(false);
    setMessage("Generando propuesta…");
    try {
      const requestBody = { version: 1, data };
      const response = await fetch(organization ? "/api/v1/studio" + route.slice(4) : route, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(organization ? {organizationId:organization.id,request:requestBody} : requestBody), signal: controller.signal,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(organization ? payload.error?.code : payload.error);
      if (payload.version !== 1 || !["generative", "test"].includes(payload.mode)) throw new Error("invalid_response");
      if (controller.signal.aborted) return;
      setMessage(payload.mode === "test" ? "Resultado del proveedor de pruebas." : "Generado con Gemini. Revisa el resultado.");
      return payload.data as T;
    } catch (error) {
      setFailed(!controller.signal.aborted);
      const code = error instanceof Error ? error.message : "";
      setMessage(controller.signal.aborted ? "Solicitud cancelada." :
        Object.hasOwn(errors, code) ? errors[code] : "IA temporalmente indisponible. Puedes reintentar.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  };
  return { mode, busy, failed, message, request, cancel: () => active.current?.abort() };
}

export function IntelligenceStatus({ ai }: { ai: ReturnType<typeof useIntelligence> }) {
  return <div className="ai-status">
    <p role="status">{ai.message || ({
      checking: "Comprobando configuración…",
      not_configured: "IA pendiente de configuración.",
      unavailable: "Servicio de IA temporalmente indisponible.",
      generative: "Gemini configurado.",
      test: "Proveedor de pruebas.",
    } as Record<string, string>)[ai.mode]}</p>
    {ai.busy && <button type="button" className="secondary" onClick={ai.cancel}>Cancelar solicitud</button>}
  </div>;
}

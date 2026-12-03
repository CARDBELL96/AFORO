import { contracts } from "../src/aiContracts";
import type { Route } from "../src/aiContracts";
import { AIError, generate } from "./aiService";
import type { AIProvider } from "./aiService";

interface Incoming extends AsyncIterable<Uint8Array> {
  url?: string; method?: string;
  headers: Record<string, string | string[] | undefined>;
}
interface Outgoing {
  destroyed: boolean;
  once(event: "close", listener: () => void): void;
  writeHead(status: number, headers: Record<string, string>): void;
  end(body: string): void;
}
export type Limits = { timeout: number; perMinute: number; concurrent: number; bytes: number };

export function createAIController(provider: AIProvider | undefined, limits: Limits) {
  let active = 0;
  const calls: number[] = [];
  return async (request: Incoming, response: Outgoing, next: () => void) => {
    const path = request.url?.split("?")[0] ?? "";
    if (!path.startsWith("/api/ai/")) return next();
    const host = request.headers.host;
    const origin = request.headers.origin;
    let status = 200;
    let result: unknown;
    let counted = false;
    const started = Date.now();
    const controller = new AbortController();
    response.once("close", () => controller.abort());
    try {
      if (typeof host !== "string" || !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) ||
          (origin !== undefined && origin !== "http://" + host) || request.headers["sec-fetch-site"] === "cross-site") {
        throw new AIError("forbidden_origin", 403);
      }
      if (path === "/api/ai/status" && request.method === "GET") {
        result = { version: 1, mode: provider?.mode ?? "not_configured" };
      } else {
        if (!Object.hasOwn(contracts, path)) throw new AIError("not_found", 404);
        if (request.method !== "POST") throw new AIError("method_not_allowed", 405);
        const contentType = request.headers["content-type"];
        if (typeof contentType !== "string" ||
            contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
          throw new AIError("invalid_input", 415);
        }
        while (calls.length && calls[0] < started - 60000) calls.shift();
        if (active >= limits.concurrent || calls.length >= limits.perMinute) throw new AIError("local_limit", 429);
        active++;
        counted = true;
        calls.push(started);
        const decoder = new TextDecoder();
        let body = "";
        let bytes = 0;
        const iterator = request[Symbol.asyncIterator]();
        const deadline = AbortSignal.timeout(Math.min(limits.timeout, 10000));
        const signal = AbortSignal.any([deadline, controller.signal]);
        let abort: () => void = () => {};
        try {
          const stopped = new Promise<never>((_, reject) => {
            abort = () => reject(new AIError(deadline.aborted ? "timeout" : "cancelled", deadline.aborted ? 408 : 499));
            if (signal.aborted) abort();
            else signal.addEventListener("abort", abort, { once: true });
          });
          while (true) {
            const chunk = await Promise.race([stopped, iterator.next()]);
            if (chunk.done) break;
            bytes += chunk.value.byteLength;
            if (bytes > limits.bytes) throw new AIError("body_too_large", 413);
            body += decoder.decode(chunk.value, { stream: true });
          }
        } finally {
          signal.removeEventListener("abort", abort);
        }
        let parsed: unknown;
        try { parsed = JSON.parse(body + decoder.decode()); }
        catch { throw new AIError("invalid_input", 400); }
        result = await generate(path as Route, parsed, provider, controller.signal, limits.timeout);
      }
    } catch (error) {
      const failure = error instanceof AIError ? error : new AIError("internal_error", 500);
      status = failure.status;
      result = { version: 1, error: failure.code };
    } finally {
      if (counted) active--;
      console.info("[aforo-ai]", Object.hasOwn(contracts, path) ? path : "status/other", status, Date.now() - started, "ms");
    }
    if (!response.destroyed) {
      response.writeHead(status, {
        "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
        ...([408, 413].includes(status) ? { Connection: "close" } : {}),
      });
      response.end(JSON.stringify(result));
    }
  };
}

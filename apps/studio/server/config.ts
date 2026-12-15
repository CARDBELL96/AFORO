import { createAIController } from "./aiController";
import { geminiProvider } from "./aiService";

export function configureAI(env: Record<string, string>) {
  const limit = (key: string, fallback: number, min: number, max: number) => {
    const value = Number(env[key]);
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  };
  const model = env.AI_MODEL?.trim();
  const key = env.GEMINI_API_KEY?.trim();
  const provider = (env.AI_PROVIDER || "gemini") === "gemini" && model && key
    ? geminiProvider(model, key) : undefined;
  return {
    port: limit("AI_PORT", 5175, 1024, 65535),
    middleware: createAIController(provider, {
      timeout: limit("AI_TIMEOUT_MS", 25000, 50, 120000),
      perMinute: limit("AI_REQUESTS_PER_MINUTE", 12, 1, 120),
      concurrent: limit("AI_CONCURRENT", 2, 1, 8),
      bytes: limit("AI_MAX_BODY_BYTES", 16384, 2048, 65536),
    }),
  };
}

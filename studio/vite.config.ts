import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { configureAI } from "./server/config";

export default defineConfig(({ mode }) => {
  const ai = configureAI(loadEnv(mode, ".", ["AI_", "GEMINI_"]));
  const env=loadEnv(mode,".",["AFORO_DEV_","VITE_AFORO_"]);
  const target=env.AFORO_DEV_API_TARGET || "http://127.0.0.1:4311";
  const origin=new URL(target);
  if(origin.origin!==target || origin.protocol!=="http:" || !["localhost","127.0.0.1"].includes(origin.hostname))
    throw new Error("Configura AFORO_DEV_API_TARGET como origen HTTP local.");
  const integrated=env.VITE_AFORO_STUDIO_CORE==="1";
  return {
    plugins: [react(), {
      name: "aforo-intelligence-local",
      configureServer(server) {
        if (!integrated) server.middlewares.use(ai.middleware);
      },
      configurePreviewServer(server) {
        if (!integrated) server.middlewares.use(ai.middleware);
      },
    }],
    server: { host: "127.0.0.1", port: ai.port, strictPort: true, proxy:{"/api/v1":target} },
    preview: { host: "127.0.0.1", port: ai.port, strictPort: true },
  };
});

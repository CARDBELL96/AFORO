import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import CoreWorkspace from "./CoreWorkspace";
import { connected } from "./core";
import "./styles.css";
import "./beta.css";
import "./beta2.css";
import "./beta21.css";
import "./beta3.css";
import "./beta32.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {connected ? <CoreWorkspace /> : <App />}
  </React.StrictMode>,
);

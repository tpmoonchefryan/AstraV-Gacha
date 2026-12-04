/// <reference types="vite/client" />
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@tcrn/ui-tokens/fonts.css";
import "@tcrn/ui-tokens/tokens.css";
import { tcrnComponentCss } from "@tcrn/ui-react/approved";
import "./styles/app.css";
import { App } from "./App";

function ensureTcrnComponentStyles(): void {
  if (typeof document === "undefined") return;
  const styleId = "tcrn-component-styles";
  if (document.getElementById(styleId) !== null) return;
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = tcrnComponentCss;
  document.head.appendChild(style);
}

ensureTcrnComponentStyles();

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Missing #root element");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && typeof navigator !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

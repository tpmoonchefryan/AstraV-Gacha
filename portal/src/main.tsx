/// <reference types="vite/client" />
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@tcrn/ui-tokens/fonts.css";
import "@tcrn/ui-tokens/tokens.css";
import "./styles/portal.css";
import { PortalApp } from "./PortalApp";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Missing #root element");
}

createRoot(rootEl).render(
  <StrictMode>
    <PortalApp />
  </StrictMode>,
);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app/App";
import "./styles/global.css";
import "./styles/quiet.css";
import "./styles/waterfront-tokens.css";
import "./styles/waterfront-shell.css";
import "./styles/waterfront-screens.css";
import "./styles/waterfront-panels.css";
import "./styles/waterfront-progress.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Mainline 的应用根节点不存在。");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/service-worker.js");
}

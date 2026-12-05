import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { setupLinks } from "./router";
import { Toasts } from "./ui";
import "./index.css";

setupLinks();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Toasts />
  </StrictMode>,
);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import CrewPreviewWindow from "./components/CrewPreviewWindow";
import ModulePreviewWindow from "./components/ModulePreviewWindow";
import "./styles.css";
import { I18nProvider } from "./lib/i18n";
import { applyMonokaiTheme, readStoredMonokaiTheme } from "./lib/monokaiThemes";
applyMonokaiTheme(readStoredMonokaiTheme());
const previewWindowKind = window.location.hash.replace(/^#\/?/u, "");
createRoot(document.getElementById("root")!).render(<StrictMode>
    <I18nProvider>
      {previewWindowKind === "module-preview" ? (<ModulePreviewWindow />) : previewWindowKind === "crew-preview" ? (<CrewPreviewWindow />) : (<App />)}
    </I18nProvider>
  </StrictMode>);

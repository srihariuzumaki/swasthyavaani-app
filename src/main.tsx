import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import App from "./App.tsx";
import "./index.css";
import "./i18n/config";

// In a browser, the Capacitor camera needs PWA Elements to open a webcam view
// (without it, it falls back to a file picker).
if (!Capacitor.isNativePlatform()) {
  import("@ionic/pwa-elements/loader").then(({ defineCustomElements }) => defineCustomElements(window));
}

createRoot(document.getElementById("root")!).render(<App />);

/**
 * True only in the browser build (`npm run build:web`). The Android/iOS app is
 * built with plain `vite build` and keeps talking to the real backend.
 */
export const WEB_DEMO = import.meta.env.VITE_WEB_DEMO === "true";

/** Base URL of the stateless serverless API that ships with the web build. */
export const WEB_API_BASE = import.meta.env.VITE_WEB_API_URL || "/api";

/** Set after an explicit logout so the guest session isn't recreated automatically. */
export const LOGGED_OUT_KEY = "sv-demo-logged-out";

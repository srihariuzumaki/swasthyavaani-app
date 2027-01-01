import { RotateCcw } from "lucide-react";
import { WEB_DEMO, LOGGED_OUT_KEY } from "@/demo/mode";
import { resetDemoData } from "@/demo/store";

/** Thin notice shown only in the browser build. */
const DemoBanner = () => {
  if (!WEB_DEMO) return null;

  const reset = () => {
    resetDemoData();
    localStorage.removeItem("auth_token");
    localStorage.removeItem(LOGGED_OUT_KEY);
    window.location.assign("/home");
  };

  return (
    <div className="flex items-center justify-center gap-3 bg-foreground px-3 py-1.5 text-center text-xs text-background">
      <span>Browser demo of the Android app. Your data stays in this browser.</span>
      <button type="button" onClick={reset} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
        <RotateCcw className="h-3 w-3" />
        Reset
      </button>
    </div>
  );
};

export default DemoBanner;

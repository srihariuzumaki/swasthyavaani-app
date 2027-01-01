import { RotateCcw } from "lucide-react";
import { WEB_DEMO, LOGGED_OUT_KEY } from "@/demo/mode";
import { resetDemoData } from "@/demo/store";

export const resetDemo = () => {
  resetDemoData();
  localStorage.removeItem("auth_token");
  localStorage.removeItem(LOGGED_OUT_KEY);
  window.location.assign("/home");
};

/** Thin notice inside the phone column; on wide screens the colophon carries it instead. */
const DemoBanner = () => {
  if (!WEB_DEMO) return null;

  return (
    <div className="flex items-center justify-between gap-3 bg-shell px-4 py-2 text-[0.8125rem] leading-snug text-shell-foreground lg:hidden">
      <span>Browser demo · data stays on this device</span>
      <button
        type="button"
        onClick={resetDemo}
        className="tap -my-2 inline-flex shrink-0 items-center gap-1.5 font-semibold text-shell-active"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        Reset
      </button>
    </div>
  );
};

export default DemoBanner;

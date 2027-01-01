import { RotateCcw } from "lucide-react";
import { WEB_DEMO } from "@/demo/mode";
import { AppLogo } from "@/components/ui/AppLogo";
import { resetDemo } from "@/components/DemoBanner";

const LANGS = ["English", "हिंदी", "தமிழ்", "తెలుగు", "বাংলা", "मराठी", "ગુજરાતી", "ಕನ್ನಡ"];

/** Shown beside the phone column on wide screens only. */
const DesktopColophon = () => {
  if (!WEB_DEMO) return null;

  return (
    <aside className="fixed left-0 top-0 hidden h-dvh w-[calc((100vw-440px)/2)] flex-col justify-between p-10 lg:flex xl:p-14">
      <div className="max-w-[20rem]">
        <AppLogo size="lg" />
        <h1 className="mt-6 text-[2.4rem] font-extrabold leading-[0.95] tracking-[-0.02em] condensed">Swasthya Vaani</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted-foreground">
          Medicine lookup, label scanning, a symptom guide and dose reminders, spoken and read in eight Indian languages.
        </p>
        <ul className="mt-6 flex flex-wrap gap-x-3 gap-y-1 text-[0.95rem] font-semibold text-foreground/80">
          {LANGS.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
      <div className="max-w-[20rem] text-[0.9rem] leading-relaxed text-muted-foreground">
        <p>This is the Android app running in your browser. Reminders and profile data stay on this device.</p>
        <button
          type="button"
          onClick={resetDemo}
          className="tap mt-2 inline-flex items-center gap-2 font-semibold text-primary underline underline-offset-4"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset demo data
        </button>
      </div>
    </aside>
  );
};

export default DesktopColophon;

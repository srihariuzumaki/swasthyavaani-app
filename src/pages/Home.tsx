import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Camera, Stethoscope, Languages } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import DisclaimerModal from "@/components/DisclaimerModal";
import LanguageSelector from "@/components/LanguageSelector";
import DayLeaf from "@/components/home/DayLeaf";
import MedicineSearch from "@/components/home/MedicineSearch";
import { AppLogo } from "@/components/ui/AppLogo";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { healthTipsService } from "@/lib/healthTipsService";

const Home = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { language, supportedLanguages } = useLanguage();
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);
  const [tips, setTips] = useState<string[]>([]);

  useEffect(() => {
    // Tips ship with emoji prefixes; the list marker already does that job.
    setTips(healthTipsService.getRandomTips(3).map((tip) => tip.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "")));
    healthTipsService.schedulePeriodicTips();
    if (localStorage.getItem("hasSeenOnboarding") === "true" && !localStorage.getItem("hasAgreedToDisclaimer")) {
      setShowDisclaimer(true);
    }
  }, []);

  const current = supportedLanguages.find((l) => l.code === language) || supportedLanguages[0];

  return (
    <main className="pb-nav">
      <header className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <AppLogo size="sm" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[1.05rem] font-bold">Swasthya Vaani</p>
            <p className="truncate text-[0.85rem] text-muted-foreground">
              {t("home.greeting", { name: user?.name || "Guest", defaultValue: "Hello, {{name}}!" })}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setShowLanguages(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-foreground/85 px-3.5 text-[0.95rem] font-bold hover:bg-muted"
            aria-label={t("profile.changeLanguage", { defaultValue: "Change Language" })}
          >
            <Languages className="h-4 w-4" aria-hidden="true" />
            <span lang={current.code}>{current.nativeName}</span>
          </button>
          <ThemeToggle />
        </div>
      </header>

      <DayLeaf />

      <div className="mt-4">
        <MedicineSearch />
      </div>

      <nav aria-label={t("home.quickActions", { defaultValue: "Quick Actions" })} className="mt-3 grid grid-cols-2 gap-2.5 px-4">
        <Link
          to="/medicine-scanner"
          className="group flex min-h-[7.5rem] flex-col justify-between rounded-[var(--radius)] bg-primary p-4 text-primary-foreground transition-transform active:scale-[0.98]"
        >
          <Camera className="h-7 w-7" aria-hidden="true" />
          <span>
            <span className="block text-[1.125rem] font-bold leading-tight">{t("home.scanStrip", { defaultValue: "Scan a strip" })}</span>
            <span className="block text-[0.875rem] leading-snug opacity-85">
              {t("home.scanStripDesc", { defaultValue: "Read the label with your camera" })}
            </span>
          </span>
        </Link>
        <Link
          to="/symptoms"
          className="sheet group flex min-h-[7.5rem] flex-col justify-between p-4 transition-transform hover:border-foreground/50 active:scale-[0.98]"
        >
          <Stethoscope className="h-7 w-7 text-primary" aria-hidden="true" />
          <span>
            <span className="block text-[1.125rem] font-bold leading-tight">{t("home.checkSymptoms", { defaultValue: "Check symptoms" })}</span>
            <span className="block text-[0.875rem] leading-snug text-muted-foreground">
              {t("home.checkSymptomsDesc", { defaultValue: "Fever, cough, pain and more" })}
            </span>
          </span>
        </Link>
      </nav>

      {tips.length > 0 && (
        <section aria-labelledby="tips-heading" className="mx-4 mt-7">
          <h2 id="tips-heading" className="text-[1.25rem] font-bold">
            {t("home.healthTips", { defaultValue: "Health tips" })}
          </h2>
          <ul className="mt-2">
            {tips.map((tip) => (
              <li key={tip} className="flex gap-3 border-b border-border py-3 text-[1rem] leading-relaxed last:border-b-0">
                <span className="mt-[0.55rem] h-2 w-2 shrink-0 rotate-45 bg-accent" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <LanguageSelector open={showLanguages} onOpenChange={setShowLanguages} />
      <DisclaimerModal open={showDisclaimer} onAgree={() => setShowDisclaimer(false)} />
    </main>
  );
};

export default Home;

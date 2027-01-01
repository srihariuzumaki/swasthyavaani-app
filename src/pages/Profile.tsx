import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Bell, Globe, Moon, Type, Contrast, ChevronRight, Pencil, LogOut, Leaf } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useNavigate } from "react-router-dom";
import LanguageSelector from "@/components/LanguageSelector";
import { useTheme } from "@/contexts/ThemeContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const Profile = () => {
  const { t } = useTranslation();
  const { logout, user } = useAuth();
  const { language, supportedLanguages } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);

  // Profile preferences state with localStorage persistence
  const [prefs, setPrefs] = useState({
    medicationReminders: localStorage.getItem("pref_reminders") !== "false",
    healthTips: localStorage.getItem("pref_health_tips") !== "false",
    largeText: localStorage.getItem("pref_large_text") === "true",
    highContrast: localStorage.getItem("pref_high_contrast") === "true",
  });

  const handleToggle = (key: keyof typeof prefs) => {
    const newVal = !prefs[key];
    setPrefs(prev => ({ ...prev, [key]: newVal }));
    localStorage.setItem(`pref_${key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`)}`, String(newVal));

    if (key === 'largeText' || key === 'highContrast') {
      const root = window.document.documentElement;
      if (newVal) {
        root.classList.add(`mode-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`);
      } else {
        root.classList.remove(`mode-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`);
      }
    }
  };

  const currentLanguage = supportedLanguages.find(l => l.code === language) || supportedLanguages[0];

  const handleLogout = () => {
    logout();
    // Clear onboarding state so user goes through onboarding again
    localStorage.removeItem("hasSeenOnboarding");
    toast.success(t("common.loggedOut", { defaultValue: "Logged out successfully!" }));
    navigate("/login");
  };

  const Row = ({
    icon: Icon,
    title,
    hint,
    checked,
    onChange,
    id,
  }: {
    icon: typeof Bell;
    title: string;
    hint: string;
    checked: boolean;
    onChange: () => void;
    id: string;
  }) => (
    <li className="flex min-h-[4.25rem] items-center gap-4 border-b border-border py-3 last:border-b-0">
      <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-[1.0625rem] font-semibold">{title}</span>
        <span className="block text-[0.9rem] text-muted-foreground">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </li>
  );

  const initials = (user?.name || "G").trim().charAt(0).toUpperCase();

  return (
    <main className="pb-nav">
      <PageHeader title={t("profile.title", { defaultValue: "Profile" })} subtitle={t("profile.managePreferences", { defaultValue: "Manage your preferences" })}>
        <div className="mt-5 flex items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-foreground text-[1.8rem] font-extrabold text-background" aria-hidden="true">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[1.3rem] font-bold leading-tight">{user?.name || "Not set"}</p>
            {user?.phone && <p className="text-[1rem] tabular-nums text-muted-foreground">{user.phone}</p>}
            {user?.email && <p className="truncate text-[1rem] text-muted-foreground">{user.email}</p>}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            aria-label={t("common.editProfile", { defaultValue: "Edit profile" })}
            onClick={() => toast.info(t("common.editComingSoon", { defaultValue: "Edit profile coming soon!" }))}
          >
            <Pencil aria-hidden="true" />
          </Button>
        </div>
      </PageHeader>

      <div className="space-y-8 px-5 pt-6">
        <section aria-labelledby="lang-heading">
          <h2 id="lang-heading" className="text-[1.25rem] font-bold">
            {t("profile.language", { defaultValue: "Language" })}
          </h2>
          <button
            type="button"
            onClick={() => setShowLanguageSelector(true)}
            className="sheet mt-3 flex w-full items-center gap-4 px-4 py-3 text-left hover:border-foreground/50"
          >
            <Globe className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span lang={currentLanguage.code} className="block text-[1.2rem] font-bold">
                {currentLanguage.nativeName}
              </span>
              <span className="block text-[0.9rem] text-muted-foreground">
                {t("profile.supports", { defaultValue: "Supports: Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada" })}
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </section>

        <section aria-labelledby="a11y-heading">
          <h2 id="a11y-heading" className="text-[1.25rem] font-bold">
            {t("profile.accessibility", { defaultValue: "Accessibility Settings" })}
          </h2>
          <ul className="mt-1">
            <Row id="pref-dark" icon={Moon} title={t("profile.darkMode", { defaultValue: "Dark Mode" })} hint={t("profile.easierOnEyes", { defaultValue: "Easier on the eyes" })} checked={theme === "dark"} onChange={toggleTheme} />
            <Row id="pref-large" icon={Type} title={t("profile.largeText", { defaultValue: "Large Text" })} hint={t("profile.increaseFontSize", { defaultValue: "Increase font size" })} checked={prefs.largeText} onChange={() => handleToggle("largeText")} />
            <Row id="pref-contrast" icon={Contrast} title={t("profile.highContrast", { defaultValue: "High Contrast" })} hint={t("profile.betterVisibility", { defaultValue: "Better visibility" })} checked={prefs.highContrast} onChange={() => handleToggle("highContrast")} />
          </ul>
        </section>

        <section aria-labelledby="notify-heading">
          <h2 id="notify-heading" className="text-[1.25rem] font-bold">
            {t("profile.notifications", { defaultValue: "Notifications" })}
          </h2>
          <ul className="mt-1">
            <Row id="pref-reminders" icon={Bell} title={t("profile.medicationReminders", { defaultValue: "Medication Reminders" })} hint={t("profile.getNotified", { defaultValue: "Get notified for your doses" })} checked={prefs.medicationReminders} onChange={() => handleToggle("medicationReminders")} />
            <Row id="pref-tips" icon={Leaf} title={t("profile.healthTips", { defaultValue: "Health Tips" })} hint={t("profile.dailyAdvice", { defaultValue: "Daily wellness advice" })} checked={prefs.healthTips} onChange={() => handleToggle("healthTips")} />
          </ul>
        </section>

        <div className="border-t border-border pt-8">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive">
                <LogOut aria-hidden="true" />
                {t("common.logOut", { defaultValue: "Log Out" })}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("common.logOut", { defaultValue: "Log Out" })}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("common.logOutConfirm", { defaultValue: "Are you sure you want to log out of your account?" })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel", { defaultValue: "Cancel" })}</AlertDialogCancel>
                <AlertDialogAction onClick={handleLogout} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  {t("common.logOut", { defaultValue: "Log Out" })}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <LanguageSelector open={showLanguageSelector} onOpenChange={setShowLanguageSelector} />
    </main>
  );
};

export default Profile;

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Check, Globe } from "lucide-react";
import { toast } from "sonner";

interface LanguageSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const LanguageSelector = ({ open, onOpenChange }: LanguageSelectorProps) => {
  const { t } = useTranslation();
  const { language, changeLanguage, supportedLanguages } = useLanguage();
  const [isChanging, setIsChanging] = useState(false);

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === language) {
      onOpenChange(false);
      return;
    }

    setIsChanging(true);
    try {
      // Close dialog first to prevent UI blocking
      onOpenChange(false);
      
      // Change language - this might cause a re-render
      await changeLanguage(langCode as any);
      
      // Wait a bit for the UI to update before showing toast
      setTimeout(() => {
        toast.success(t("common.languageChanged", { defaultValue: "Language changed successfully!" }));
      }, 300);
    } catch (error) {
      console.error("Failed to change language:", error);
      toast.error(t("common.languageChangeError", { defaultValue: "Failed to change language" }));
      setIsChanging(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" aria-hidden="true" />
            {t("profile.changeLanguage", { defaultValue: "Change Language" })}
          </DialogTitle>
        </DialogHeader>
        <ul className="grid grid-cols-2 gap-2">
          {supportedLanguages.map((lang) => {
            const active = language === lang.code;
            return (
              <li key={lang.code}>
                <button
                  type="button"
                  lang={lang.code}
                  aria-pressed={active}
                  onClick={() => handleLanguageChange(lang.code)}
                  disabled={isChanging}
                  className={`relative flex w-full flex-col items-start rounded-xl border-[1.5px] px-4 py-3 text-left transition-colors disabled:opacity-50 ${
                    active ? "border-primary bg-primary-soft" : "border-border bg-card hover:border-foreground/60"
                  }`}
                >
                  <span className="text-[1.3rem] font-bold leading-tight">{lang.nativeName}</span>
                  <span className="text-[0.85rem] text-muted-foreground">{lang.name}</span>
                  {active && <Check className="absolute right-3 top-3 h-5 w-5 text-primary" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
};

export default LanguageSelector;

import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/layout/PageHeader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, AlertTriangle, Info, Volume2, VolumeX, ScanLine, FileText } from "lucide-react";
import { LogoLoader } from "@/components/ui/logo-loader";
import apiClient from "@/lib/api";
import { SPEAKER_OPTIONS, getStoredVoice } from "@/lib/voices";
import { useLanguage } from "@/contexts/LanguageContext";
import voiceService from "@/lib/voiceService";


const MedicineDetail = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [medicine, setMedicine] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScanned, setIsScanned] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingSection, setSpeakingSection] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<string>(() => getStoredVoice(language));

  useEffect(() => {
    setSelectedVoice(getStoredVoice(language));
  }, [language]);

  useEffect(() => {
    return () => {
      voiceService.stopSpeaking();
    };
  }, []);

  const handleVoiceChange = (value: string) => {
    setSelectedVoice(value);
    if (typeof window !== "undefined") {
      localStorage.setItem(`voice_preference_${language}`, value);
    }
  };

  useEffect(() => {
    const fetchMedicine = async () => {
      try {
        setLoading(true);
        // Check if this is a scanned result from URL params
        setIsScanned(searchParams.get('scanned') === 'true');

        const response = await apiClient.getMedicine(id!, language);
        if (response.status === 'success' && response.data?.medicine) {
          setMedicine(response.data.medicine);
        } else {
          setError("Medicine not found");
        }
      } catch (err) {
        console.error("Error fetching medicine:", err);
        setError("Failed to load medicine details");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchMedicine();
    }
  }, [id, language, searchParams]);

  if (loading) {
    return (
      <main className="grid min-h-[70dvh] place-items-center pb-nav">
        <LogoLoader size="lg" showText text={t("common.loading", { defaultValue: "Loading..." })} />
      </main>
    );
  }

  if (error || !medicine) {
    return (
      <main className="pb-nav">
        <PageHeader back title={t("medicine.notFound", { defaultValue: "Medicine not found" })} />
        <div className="px-5 pt-6">
          <p className="text-[1.05rem] leading-relaxed text-muted-foreground">
            {error || t("medicine.notFoundBody", { defaultValue: "The medicine you're looking for doesn't exist or has been removed." })}
          </p>
          <Button onClick={() => navigate("/home")} size="lg" className="mt-5 w-full">
            {t("medicine.searchAgain", { defaultValue: "Search again" })}
          </Button>
        </div>
      </main>
    );
  }

  const translationData = medicine.translations?.[language];
  const localizedName = translationData?.name || medicine.name;
  const localizedGenericName = translationData?.genericName || medicine.genericName;
  const localizedDescription = translationData?.description || medicine.description;
  const translatedIndications = medicine.multilingualIndications?.[language];
  const localizedIndications = translatedIndications && translatedIndications.length > 0
    ? translatedIndications
    : medicine.indications || [];

  const handleSectionVoice = async (section: string, text: string) => {
    // Stop any currently playing audio
    if (speakingSection) {
      voiceService.stopSpeaking();
      setSpeakingSection(null);
      if (speakingSection === section) {
        return; // If clicking the same section, just stop
      }
    }

    setSpeakingSection(section);

    try {
      await voiceService.textToSpeech(text, language, selectedVoice);
    } catch (error) {
      console.error('Section voice error:', error);
    } finally {
      setSpeakingSection(null);
    }
  };

  const handleVoiceOutput = async () => {
    if (!medicine) return;

    if (isSpeaking) {
      voiceService.stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);

    try {
      let textToSpeak = `${localizedName}. `;
      if (localizedGenericName) {
        textToSpeak += `Generic name: ${localizedGenericName}. `;
      }
      if (localizedDescription) {
        textToSpeak += `${localizedDescription}. `;
      }
      if (localizedIndications.length > 0) {
        textToSpeak += `Uses: ${localizedIndications.join(', ')}. `;
      }
      if (medicine.dosage?.adult) {
        textToSpeak += `Dosage for adults: ${medicine.dosage.adult.min || 'As directed'}${medicine.dosage.adult.max && medicine.dosage.adult.max !== medicine.dosage.adult.min ? ` to ${medicine.dosage.adult.max}` : ''}. `;
      }
      if (medicine.sideEffects && medicine.sideEffects.length > 0) {
        textToSpeak += `Side effects: ${medicine.sideEffects.slice(0, 3).join(', ')}. `;
      }
      textToSpeak += `Please consult a doctor before taking this medicine.`;

      await voiceService.textToSpeech(textToSpeak, language, selectedVoice);
    } catch (error) {
      console.error('Voice output error:', error);
    } finally {
      setIsSpeaking(false);
    }
  };

  const Listen = ({ section, text }: { section: string; text: string }) => (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => handleSectionVoice(section, text)}
      aria-pressed={speakingSection === section}
      className="-mr-2 h-11 shrink-0 text-primary"
    >
      {speakingSection === section ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      {speakingSection === section ? t("common.stop", { defaultValue: "Stop" }) : t("common.listen", { defaultValue: "Listen" })}
    </Button>
  );

  const Section = ({ title, listen, children }: { title: string; listen?: { section: string; text: string }; children: React.ReactNode }) => (
    <section className="border-t border-border px-5 py-5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-[1.2rem] font-bold">{title}</h2>
        {listen && <Listen {...listen} />}
      </div>
      <div className="mt-1">{children}</div>
    </section>
  );

  const Bullets = ({ items, tone = "neutral" }: { items: string[]; tone?: "neutral" | "good" | "warn" }) => (
    <ul>
      {items.map((item, idx) => (
        <li key={idx} className="flex gap-3 py-1.5 text-[1rem] leading-relaxed">
          <span
            aria-hidden="true"
            className={`mt-[0.6rem] shrink-0 ${
              tone === "good" ? "h-2 w-2 rotate-45 bg-accent" : tone === "warn" ? "h-1.5 w-3 rounded-full bg-primary" : "h-1.5 w-1.5 rounded-full bg-foreground/60"
            }`}
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );

  const dosageText = () => {
    let text = "";
    const range = (d: any, fallback: string) =>
      !d.min ? fallback : d.max && d.max !== d.min && !/\d\s*[-–]\s*\d/.test(d.min) ? `${d.min} to ${d.max}` : d.min;
    if (medicine.dosage?.adult) text += `Adults: ${range(medicine.dosage.adult, "As directed")} ${medicine.dosage.adult.frequency || ""}. `;
    if (medicine.dosage?.pediatric) text += `Children: ${range(medicine.dosage.pediatric, "Consult doctor")} ${medicine.dosage.pediatric.frequency || ""}.`;
    return text;
  };

  return (
    <main className="pb-nav">
      <header className="leaf px-5 pb-5 pt-3">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="tap -ml-3 inline-flex items-center gap-1.5 rounded-full px-3 font-semibold hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            {t("common.back", { defaultValue: "Back" })}
          </button>
          {isScanned && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[0.85rem] font-bold text-secondary-foreground">
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              {t("medicine.scanned", { defaultValue: "From your scan" })}
            </span>
          )}
        </div>

        <h1 className="condensed mt-3 text-[2.6rem] font-extrabold leading-[0.95] tracking-[-0.02em] [overflow-wrap:anywhere]">{localizedName}</h1>
        {localizedGenericName && <p className="mt-1.5 text-[1.125rem] font-semibold text-muted-foreground">{localizedGenericName}</p>}

        <div className="mt-3 flex flex-wrap gap-2">
          {medicine.category && (
            <span className="rounded-full bg-muted px-3 py-1 text-[0.875rem] font-semibold capitalize">{medicine.category}</span>
          )}
          {medicine.isPrescriptionRequired && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[0.875rem] font-bold text-primary">
              <FileText className="h-4 w-4" aria-hidden="true" />
              {t("medicine.prescriptionRequired", { defaultValue: "Prescription Required" })}
            </span>
          )}
        </div>
        {medicine.commonNames && medicine.commonNames.length > 0 && (
          <p className="mt-3 text-[0.95rem] text-muted-foreground">
            <span className="font-semibold text-foreground">{t("medicine.alsoSoldAs", { defaultValue: "Also sold as" })}:</span> {medicine.commonNames.join(", ")}
          </p>
        )}

        <div className="mt-5 flex items-center gap-2">
          <Button onClick={handleVoiceOutput} size="lg" className="flex-1" aria-pressed={isSpeaking}>
            {isSpeaking ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
            {isSpeaking ? t("medicine.stopReading", { defaultValue: "Stop reading" }) : t("medicine.readAloud", { defaultValue: "Read aloud" })}
          </Button>
          <Select value={selectedVoice} onValueChange={handleVoiceChange}>
            <SelectTrigger className="h-14 w-[9.5rem]" aria-label={t("medicine.voiceSelection", { defaultValue: "Voice" })}>
              <SelectValue placeholder="Voice" />
            </SelectTrigger>
            <SelectContent>
              {SPEAKER_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </header>

      <div className="animate-fade-in pt-2">
        {medicine.image && (
          <figure className="mx-5 my-4 overflow-hidden rounded-[var(--radius)] border">
            <img
              src={medicine.image}
              alt={localizedName}
              className="aspect-video w-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).closest("figure")!.style.display = "none";
              }}
            />
            <figcaption className="px-3 py-2 text-[0.85rem] text-muted-foreground">
              {t("medicine.imageDisclaimer", { defaultValue: "Image for illustration purposes only" })}
            </figcaption>
          </figure>
        )}

        {localizedDescription && (
          <section className="px-5 py-5">
            <p className="text-[1.0625rem] leading-relaxed">{localizedDescription}</p>
            <p className="mt-3 flex gap-2 rounded-lg bg-muted px-3 py-2.5 text-[0.9rem] leading-snug text-foreground/80">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t("medicine.disclaimer", { defaultValue: "This information is for reference purposes only. Always consult a qualified healthcare professional before making any medical decisions or starting any medication." })}
            </p>
          </section>
        )}

        {medicine.dosage && (medicine.dosage.adult || medicine.dosage.pediatric) && (
          <Section title={t("medicine.dosage", { defaultValue: "Dosage" })} listen={{ section: "dosage", text: dosageText() }}>
            <table className="w-full text-left text-[1rem]">
              <thead>
                <tr className="label-caps text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 font-bold">{t("medicine.who", { defaultValue: "Who" })}</th>
                  <th scope="col" className="py-2 pr-3 font-bold">{t("medicine.amount", { defaultValue: "Amount" })}</th>
                  <th scope="col" className="py-2 font-bold">{t("medicine.howOften", { defaultValue: "How often" })}</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {medicine.dosage.adult && (
                  <tr className="border-t border-border align-top">
                    <th scope="row" className="py-3 pr-3 font-bold">{t("medicine.adults", { defaultValue: "Adults" })}</th>
                    <td className="py-3 pr-3">
                      {medicine.dosage.adult.min || "As directed"}
                      {medicine.dosage.adult.max && medicine.dosage.adult.max !== medicine.dosage.adult.min && !/\d\s*[-–]\s*\d/.test(medicine.dosage.adult.min || "") ? ` – ${medicine.dosage.adult.max}` : ""}
                    </td>
                    <td className="py-3">{medicine.dosage.adult.frequency || "—"}</td>
                  </tr>
                )}
                {medicine.dosage.pediatric && (
                  <tr className="border-t border-border align-top">
                    <th scope="row" className="py-3 pr-3 font-bold">{t("medicine.children", { defaultValue: "Children" })}</th>
                    <td className="py-3 pr-3">
                      {medicine.dosage.pediatric.min || "Consult doctor"}
                      {medicine.dosage.pediatric.max && medicine.dosage.pediatric.max !== medicine.dosage.pediatric.min && !/\d\s*[-–]\s*\d/.test(medicine.dosage.pediatric.min || "") ? ` – ${medicine.dosage.pediatric.max}` : ""}
                    </td>
                    <td className="py-3">{medicine.dosage.pediatric.frequency || "—"}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </Section>
        )}

        {localizedIndications.length > 0 && (
          <Section title={t("medicine.uses", { defaultValue: "Uses" })} listen={{ section: "usages", text: localizedIndications.join(". ") }}>
            <Bullets items={localizedIndications} tone="good" />
          </Section>
        )}

        {medicine.sideEffects && medicine.sideEffects.length > 0 && (
          <Section title={t("medicine.sideEffects", { defaultValue: "Side Effects" })} listen={{ section: "sideEffects", text: medicine.sideEffects.join(". ") }}>
            <Bullets items={medicine.sideEffects} />
          </Section>
        )}

        {medicine.precautions && medicine.precautions.length > 0 && (
          <Section title={t("medicine.precautions", { defaultValue: "Precautions" })}>
            <Bullets items={medicine.precautions} />
          </Section>
        )}

        {((medicine.contraindications && medicine.contraindications.length > 0) || (medicine.warnings && medicine.warnings.length > 0)) && (
          <section className="mx-4 my-3 rounded-[var(--radius)] bg-primary-soft px-4 py-4">
            <h2 className="flex items-center gap-2 text-[1.2rem] font-bold text-primary">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              {medicine.contraindications?.length > 0
                ? t("medicine.doNotTake", { defaultValue: "Do not take if" })
                : t("medicine.warnings", { defaultValue: "Warnings" })}
            </h2>
            {medicine.contraindications?.length > 0 && <Bullets items={medicine.contraindications} tone="warn" />}
            {medicine.warnings?.length > 0 && (
              <>
                {medicine.contraindications?.length > 0 && (
                  <h3 className="mt-3 text-[1rem] font-bold">{t("medicine.warnings", { defaultValue: "Warnings" })}</h3>
                )}
                <Bullets items={medicine.warnings} tone="warn" />
              </>
            )}
          </section>
        )}

        {medicine.ageRestrictions && (medicine.ageRestrictions.minimumAge || medicine.ageRestrictions.notes) && (
          <Section title={t("medicine.ageRestrictions", { defaultValue: "Age Restrictions" })}>
            {medicine.ageRestrictions.minimumAge && (
              <p className="text-[1rem]">
                <span className="font-semibold">{t("medicine.minAge", { defaultValue: "Minimum Age:" })}</span>{" "}
                <span className="tabular-nums">
                  {medicine.ageRestrictions.minimumAge.value} {medicine.ageRestrictions.minimumAge.unit}
                </span>
              </p>
            )}
            {medicine.ageRestrictions.notes && <p className="mt-1 text-[1rem] leading-relaxed text-muted-foreground">{medicine.ageRestrictions.notes}</p>}
          </Section>
        )}

        {medicine.storageInstructions && (
          <Section title={t("medicine.storage", { defaultValue: "Storage" })}>
            <p className="text-[1rem] leading-relaxed">{medicine.storageInstructions}</p>
          </Section>
        )}
      </div>
    </main>
  );
};

export default MedicineDetail;

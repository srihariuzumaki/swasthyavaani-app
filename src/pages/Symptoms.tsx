import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  X,
  ChevronRight,
  AlertCircle,
  Mic,
  Loader2,
  Search,
  Volume2,
  VolumeX,
  Square,
  Check,
  Info,
  MessageSquareText,
} from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import api from "@/lib/api";
import { SPEAKER_OPTIONS, getStoredVoice } from "@/lib/voices";
import voiceService from "@/lib/voiceService";



interface Symptom {
  _id: string;
  name: string;
  category: string;
  severity: string;
  description: string;
  translations?: {
    en?: { name: string; description: string };
    hi?: { name: string; description: string };
    ta?: { name: string; description: string };
    te?: { name: string; description: string };
    bn?: { name: string; description: string };
    mr?: { name: string; description: string };
    gu?: { name: string; description: string };
    kn?: { name: string; description: string };
  };
}

interface MedicineSuggestion {
  medicine: {
    _id: string;
    name: string;
    genericName?: string;
    description?: string;
  };
  dosage: string;
  notes?: string;
}

interface SymptomCheckResult {
  symptoms: Symptom[];
  suggestions: {
    medicines: MedicineSuggestion[];
    homeRemedies: string[];
    warnings: string[];
  };
}

const Symptoms = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [selectedSymptomIds, setSelectedSymptomIds] = useState<string[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingSymptoms, setIsCheckingSymptoms] = useState(false);
  const [results, setResults] = useState<SymptomCheckResult | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [customText, setCustomText] = useState("");
  const [filteredSymptoms, setFilteredSymptoms] = useState<Symptom[]>([]);
  
  // Voice state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingSection, setSpeakingSection] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<string>(() => getStoredVoice(language));

  // Fetch symptoms on mount
  useEffect(() => {
    fetchSymptoms();
  }, []);

  // Update voice when language changes
  useEffect(() => {
    setSelectedVoice(getStoredVoice(language));
  }, [language]);

  // Cleanup voice on unmount
  useEffect(() => {
    return () => {
      voiceService.stopSpeaking();
    };
  }, []);

  // Filter symptoms based on search query
  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredSymptoms(symptoms);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = symptoms.filter(symptom => {
        // Search in English name
        if (symptom.name.toLowerCase().includes(query)) return true;

        // Search in translated names
        if (symptom.translations) {
          for (const lang of Object.keys(symptom.translations)) {
            const translation = symptom.translations[lang as keyof typeof symptom.translations];
            if (translation?.name.toLowerCase().includes(query)) return true;
          }
        }

        return false;
      });
      setFilteredSymptoms(filtered);
    }
  }, [searchQuery, symptoms]);

  const fetchSymptoms = async () => {
    try {
      setIsLoading(true);
      const response = await api.get<{ symptoms: Symptom[] }>('/symptoms', {
        limit: '20'
      });

      if (response.status === 'success' && response.data) {
        setSymptoms(response.data.symptoms);
        setFilteredSymptoms(response.data.symptoms);
      }
    } catch (error: any) {
      console.error('Error fetching symptoms:', error);
      toast.error('Failed to load symptoms');
    } finally {
      setIsLoading(false);
    }
  };

  const getSymptomName = (symptom: Symptom) => {
    // Return translated name if available, otherwise English name
    if (symptom.translations && symptom.translations[language as keyof typeof symptom.translations]) {
      return symptom.translations[language as keyof typeof symptom.translations]?.name || symptom.name;
    }
    return symptom.name;
  };

  const toggleSymptom = (symptomId: string) => {
    setSelectedSymptomIds(prev =>
      prev.includes(symptomId)
        ? prev.filter(id => id !== symptomId)
        : [...prev, symptomId]
    );
  };

  const removeSymptom = (symptomId: string) => {
    setSelectedSymptomIds(prev => prev.filter(id => id !== symptomId));
  };

  const handleCheck = async () => {
    if (selectedSymptomIds.length === 0) {
      toast.error(t("symptoms.selectAtLeastOne", { defaultValue: "Please select at least one symptom" }));
      return;
    }

    try {
      setIsCheckingSymptoms(true);
      const response = await api.post<SymptomCheckResult>('/symptoms/check', {
        symptoms: selectedSymptomIds,
        language: language
      });

      if (response.status === 'success' && response.data) {
        setResults(response.data);
        setShowResults(true);
      }
    } catch (error: any) {
      console.error('Error checking symptoms:', error);
      toast.error('Failed to check symptoms. Please try again.');
    } finally {
      setIsCheckingSymptoms(false);
    }
  };

  const handleReset = () => {
    setSelectedSymptomIds([]);
    setShowResults(false);
    setResults(null);
    setSearchQuery("");
    setCustomText("");
    voiceService.stopSpeaking();
    setSpeakingSection(null);
  };

  // Voice handlers
  const handleVoiceChange = (value: string) => {
    setSelectedVoice(value);
    if (typeof window !== "undefined") {
      localStorage.setItem(`voice_preference_${language}`, value);
    }
  };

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
    setIsSpeaking(true);

    try {
      await voiceService.textToSpeech(text, language, selectedVoice);
    } catch (error) {
      console.error('Section voice error:', error);
    } finally {
      setSpeakingSection(null);
      setIsSpeaking(false);
    }
  };

  // Enhanced voice input handler with multilingual matching
  const handleVoiceInput = async () => {
    try {
      if (isVoiceRecording) {
        // Stop recording
        setIsVoiceRecording(false);
        setIsProcessingVoice(true);

        const audioBlob = await voiceService.stopRecording();

        // Convert speech to text
        const transcribedText = await voiceService.speechToText(audioBlob, language);

        if (transcribedText) {
          setIsProcessingVoice(false);

          // Try to match transcribed text with symptoms (check all language translations)
          const query = transcribedText.toLowerCase();
          const matchedSymptom = symptoms.find(symptom => {
            // Check English name
            if (symptom.name.toLowerCase().includes(query) || query.includes(symptom.name.toLowerCase())) {
              return true;
            }

            // Check all translations
            if (symptom.translations) {
              for (const lang of Object.keys(symptom.translations)) {
                const translation = symptom.translations[lang as keyof typeof symptom.translations];
                if (translation?.name.toLowerCase().includes(query) || query.includes(translation?.name.toLowerCase())) {
                  return true;
                }
              }
            }

            return false;
          });

          if (matchedSymptom && !selectedSymptomIds.includes(matchedSymptom._id)) {
            toggleSymptom(matchedSymptom._id);
            toast.success(`Added: ${getSymptomName(matchedSymptom)}`);
          } else if (matchedSymptom) {
            toast.info(`${getSymptomName(matchedSymptom)} is already selected`);
          } else {
            // No match found - use as custom symptom
            setCustomText(transcribedText);
            toast.success(t("symptoms.voiceCaptured", { defaultValue: "Voice input captured. You can now analyze this symptom." }));
          }
        } else {
          setIsProcessingVoice(false);
          toast.error("Could not understand speech. Please try again.");
        }
      } else {
        // Start recording
        setIsVoiceRecording(true);
        await voiceService.startRecording();
        toast.info(t("symptoms.listening", { defaultValue: "Listening… say a symptom, then tap stop." }));
      }
    } catch (error: any) {
      console.error('Voice input error:', error);
      setIsVoiceRecording(false);
      setIsProcessingVoice(false);
      toast.error(error.message || "Voice input failed. Please try selecting manually.");
    }
  };

  const getSelectedSymptoms = () => {
    return symptoms.filter(s => selectedSymptomIds.includes(s._id));
  };

  const handleAnalyze = async () => {
    if (!customText.trim()) {
      toast.error(t("symptoms.enterSymptom", { defaultValue: "Please describe your symptom" }));
      return;
    }
    try {
      setIsCheckingSymptoms(true);
      const response = await api.post<any>("/symptoms/analyze", { symptomText: customText, language });
      if (response.status === "success" && response.data) {
        const aiData = response.data;
        setResults({
          symptoms: [
            { _id: "custom", name: aiData.symptomName || customText, category: "custom", severity: "unknown", description: aiData.description || "" },
          ],
          suggestions: {
            medicines: (aiData.suggestedMedicines || []).map((m: any) => ({
              medicine: { _id: "custom", name: m.name, description: m.notes },
              dosage: m.dosage,
              notes: m.notes,
            })),
            homeRemedies: aiData.homeRemedies || [],
            warnings: aiData.whenToSeeDoctor || [],
          },
        });
        setShowResults(true);
      }
    } catch (error: any) {
      console.error("Error analyzing symptom:", error);
      toast.error(error?.message || t("symptoms.analyzeFailed", { defaultValue: "Could not analyse right now. Please try again." }));
    } finally {
      setIsCheckingSymptoms(false);
    }
  };

  const ListenButton = ({ section, text }: { section: string; text: string }) => (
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

  const selected = getSelectedSymptoms();
  const urgentSymptoms = showResults
    ? symptoms.filter((s: any) => s.urgent && results?.symptoms.some((r) => r._id === s._id))
    : [];

  return (
    <main className="pb-nav">
      <PageHeader
        title={t("symptoms.title", { defaultValue: "Symptom Checker" })}
        subtitle={t("symptoms.subtitle", { defaultValue: "Select your symptoms to get medicine suggestions" })}
      />

      {!showResults && (
        <div className="px-5 pt-5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                placeholder={t("symptoms.searchPlaceholder", { defaultValue: "Search symptoms..." })}
                aria-label={t("symptoms.searchPlaceholder", { defaultValue: "Search symptoms" })}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-14 border-foreground/85 pl-12"
              />
            </div>
            <button
              type="button"
              onClick={handleVoiceInput}
              disabled={isProcessingVoice}
              aria-pressed={isVoiceRecording}
              aria-label={isVoiceRecording ? t("home.stopListening", { defaultValue: "Stop listening" }) : t("symptoms.voiceInput", { defaultValue: "Say a symptom" })}
              className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl transition-colors disabled:opacity-70 ${
                isVoiceRecording ? "animate-voice bg-primary text-primary-foreground" : "bg-foreground text-background hover:bg-foreground/85"
              }`}
            >
              {isProcessingVoice ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : isVoiceRecording ? <Square className="h-5 w-5 fill-current" aria-hidden="true" /> : <Mic className="h-6 w-6" aria-hidden="true" />}
            </button>
          </div>

          <div className="mt-6 flex items-baseline justify-between">
            <h2 className="text-[1.25rem] font-bold">
              {searchQuery
                ? t("symptoms.matching", { count: filteredSymptoms.length, defaultValue: "Matching ({{count}})" })
                : t("symptoms.commonSymptoms", { defaultValue: "Common Symptoms" })}
            </h2>
            {selected.length > 0 && (
              <button type="button" onClick={handleReset} className="tap -mr-2 px-2 text-[0.95rem] font-semibold text-primary underline">
                {t("symptoms.clearAll", { defaultValue: "Clear All" })}
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="mt-3 flex flex-wrap gap-2" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 w-28 animate-pulse rounded-full bg-muted" />
              ))}
            </div>
          ) : filteredSymptoms.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-input px-4 py-6 text-center text-muted-foreground">
              {t("symptoms.noneMatching", { query: searchQuery, defaultValue: "No symptom matches “{{query}}”. Describe it in your own words below." })}
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("symptoms.commonSymptoms", { defaultValue: "Common Symptoms" })}>
              {filteredSymptoms.map((symptom) => {
                const on = selectedSymptomIds.includes(symptom._id);
                return (
                  <li key={symptom._id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleSymptom(symptom._id)}
                      className={`inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] px-4 text-[1rem] font-semibold transition-colors ${
                        on ? "border-foreground bg-foreground text-background" : "border-input bg-card hover:border-foreground"
                      }`}
                    >
                      {on && <Check className="h-4 w-4" aria-hidden="true" />}
                      {getSymptomName(symptom)}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <Button onClick={handleCheck} size="lg" disabled={selectedSymptomIds.length === 0 || isCheckingSymptoms} className="mt-5 w-full">
            {isCheckingSymptoms && selectedSymptomIds.length > 0 ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                {t("symptoms.checking", { defaultValue: "Checking…" })}
              </>
            ) : (
              <>
                {selectedSymptomIds.length > 0
                  ? t("symptoms.checkCount", { count: selectedSymptomIds.length, defaultValue: "Check {{count}} selected" })
                  : t("symptoms.checkSymptoms", { defaultValue: "Check Symptoms" })}
                <ChevronRight aria-hidden="true" />
              </>
            )}
          </Button>

          <section aria-labelledby="custom-heading" className="mt-10 border-t border-border pt-6">
            <h2 id="custom-heading" className="text-[1.25rem] font-bold">
              {t("symptoms.customSymptomTitle", { defaultValue: "Have a specific symptom?" })}
            </h2>
            <p className="mt-1 text-[1rem] leading-relaxed text-muted-foreground">
              {t("symptoms.customSymptomDesc", { defaultValue: "Describe your symptom in your own words and let our AI analyze it." })}
            </p>
            <label htmlFor="custom-symptom" className="sr-only">
              {t("symptoms.customSymptomTitle", { defaultValue: "Describe your symptom" })}
            </label>
            <textarea
              id="custom-symptom"
              className="mt-3 min-h-[7.5rem] w-full rounded-xl border-[1.5px] border-input bg-card p-4 text-[1.05rem] leading-relaxed placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
              placeholder={t("symptoms.customSymptomPlaceholder", { defaultValue: "E.g., I have a sharp pain in my stomach after eating spicy food..." })}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
            />
            <Button onClick={handleAnalyze} disabled={!customText.trim() || isCheckingSymptoms} variant="outline" size="lg" className="mt-3 w-full">
              {isCheckingSymptoms && customText.trim() ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  {t("symptoms.analyzing", { defaultValue: "Analysing…" })}
                </>
              ) : (
                <>
                  <MessageSquareText aria-hidden="true" />
                  {t("symptoms.analyzeWithAI", { defaultValue: "Analyze with AI" })}
                </>
              )}
            </Button>
          </section>
        </div>
      )}

      {showResults && results && (
        <div className="animate-fade-in px-4 pt-5">
          {urgentSymptoms.length > 0 && (
            <section role="alert" className="mb-4 rounded-[var(--radius)] bg-primary px-5 py-4 text-primary-foreground">
              <h2 className="flex items-center gap-2 text-[1.35rem] font-extrabold">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
                {t("symptoms.getHelpNow", { defaultValue: "Get medical help now" })}
              </h2>
              <p className="mt-1 text-[1rem] leading-snug">
                {t("symptoms.urgentBody", {
                  names: urgentSymptoms.map((s) => getSymptomName(s)).join(", "),
                  defaultValue: "{{names}} can be a sign of an emergency. Call 108 or go to the nearest hospital, especially if you notice:",
                })}
              </p>
              <ul className="mt-2">
                {urgentSymptoms.flatMap((s: any) => s.whenToSeeDoctor || []).map((w: string) => (
                  <li key={w} className="flex gap-3 py-1 text-[1rem] font-semibold">
                    <span className="mt-[0.6rem] h-1.5 w-3 shrink-0 rounded-full bg-primary-foreground" aria-hidden="true" />
                    {w}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <article className="leaf px-5 pb-5 pt-4">
            <h2 className="condensed text-[1.9rem] font-extrabold leading-tight">
              {results.symptoms.map((s) => getSymptomName(s)).join(", ")}
            </h2>
            <div className="mt-3 flex items-center justify-end">
              <label className="flex items-center gap-2 text-[0.9rem] font-semibold text-muted-foreground">
                {t("symptoms.voice", { defaultValue: "Voice" })}
                <Select value={selectedVoice} onValueChange={handleVoiceChange}>
                  <SelectTrigger className="h-10 w-[9.5rem] text-[0.9rem]">
                    <SelectValue placeholder="Select voice" />
                  </SelectTrigger>
                  <SelectContent>
                    {SPEAKER_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
            {results.symptoms[0]?.description && results.symptoms[0]._id === "custom" && (
              <p className="mt-2 text-[1rem] leading-relaxed text-muted-foreground">{results.symptoms[0].description}</p>
            )}
            <p className="mt-3 flex gap-2 rounded-lg bg-muted px-3 py-2.5 text-[0.9rem] leading-snug text-foreground/80">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t("symptoms.disclaimer", { defaultValue: "This is for information only. Please consult a doctor for proper diagnosis." })}
            </p>

            {results.suggestions.medicines.length > 0 && (
              <section className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-[1.15rem] font-bold">
                    {t("symptoms.suggestedMedicines", { defaultValue: "Suggested Medicines" })}
                    {urgentSymptoms.length > 0 && (
                      <span className="block text-[0.875rem] font-semibold text-muted-foreground">
                        {t("symptoms.notForUrgent", { defaultValue: "For your other symptoms only" })}
                      </span>
                    )}
                  </h3>
                  <ListenButton
                    section="medicines"
                    text={results.suggestions.medicines
                      .map((m) => `${m.medicine.name}. ${m.medicine.genericName ? `${m.medicine.genericName}.` : ""} ${m.dosage}. ${m.notes || ""}`)
                      .join(". ")}
                  />
                </div>
                <ul className="mt-1">
                  {results.suggestions.medicines.map((sug, index) => (
                    <li key={index} className="border-b border-border py-3 last:border-b-0">
                      <p className="text-[1.0625rem] font-bold">
                        {sug.medicine.name}
                        {sug.medicine.genericName && <span className="font-medium text-muted-foreground"> · {sug.medicine.genericName}</span>}
                      </p>
                      {sug.dosage && (
                        <p className="mt-0.5 text-[0.95rem]">
                          <span className="font-semibold">{t("symptoms.dosage", { defaultValue: "Dosage" })}:</span> {sug.dosage}
                        </p>
                      )}
                      {sug.notes && <p className="mt-0.5 text-[0.95rem] text-muted-foreground">{sug.notes}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {results.suggestions.homeRemedies.length > 0 && (
              <section className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-[1.15rem] font-bold">{t("symptoms.homeRemedies", { defaultValue: "Home Remedies" })}</h3>
                  <ListenButton section="remedies" text={results.suggestions.homeRemedies.join(". ")} />
                </div>
                <ul className="mt-1">
                  {results.suggestions.homeRemedies.map((remedy, index) => (
                    <li key={index} className="flex gap-3 py-2 text-[1rem] leading-relaxed">
                      <span className="mt-[0.55rem] h-2 w-2 shrink-0 rotate-45 bg-accent" aria-hidden="true" />
                      <span>{remedy}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {results.suggestions.warnings.length > 0 && (
              <section className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-[1.15rem] font-bold text-primary">
                    <AlertCircle className="h-5 w-5" aria-hidden="true" />
                    {t("symptoms.whenToSeeDoctor", { defaultValue: "When to See a Doctor" })}
                  </h3>
                  <ListenButton section="warnings" text={results.suggestions.warnings.join(". ")} />
                </div>
                <ul>
                  {results.suggestions.warnings.map((warning, index) => (
                    <li key={index} className="flex gap-3 py-1.5 text-[1rem] leading-relaxed">
                      <span className="mt-[0.6rem] h-1.5 w-3 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{warning}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          <Button onClick={handleReset} variant="outline" size="lg" className="mt-5 w-full">
            {t("symptoms.checkDifferentSymptoms", { defaultValue: "Check Different Symptoms" })}
          </Button>
        </div>
      )}
    </main>
  );
};

export default Symptoms;

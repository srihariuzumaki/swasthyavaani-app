import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Search, Mic, Square, Loader2, X, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import apiClient, { MedicineSearchResponse, MedicineData, ApiResponse } from "@/lib/api";

/** Medicine search with typed suggestions, voice input in the chosen language, and in-flow results. */
const MedicineSearch = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [results, setResults] = useState<MedicineData[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [lastQuery, setLastQuery] = useState("");
  const [recording, setRecording] = useState(false);
  const [processingVoice, setProcessingVoice] = useState(false);

  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res: any = await apiClient.get(`/medicines/suggestions?query=${encodeURIComponent(query)}`);
        const list: string[] = res.data?.suggestions || res.data?.data?.suggestions || [];
        setSuggestions(list);
        setShowSuggestions(list.length > 0);
      } catch {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [query]);

  const runSearch = async (override?: string, original?: string) => {
    const q = (override ?? query).trim();
    if (!q) return;
    setShowSuggestions(false);
    setResults([]);
    setSearching(true);
    setShowResults(true);
    setLastQuery(original ?? q);
    try {
      const res = (await apiClient.searchMedicines({ search: q, lang: language })) as ApiResponse<MedicineSearchResponse>;
      if (res.status === "success") {
        const meds = res.data?.medicines || [];
        setResults(meds);
        apiClient
          .post("/users/search-history", { query: (original ?? q).trim(), type: "text", resultCount: meds.length })
          .catch(() => undefined);
      } else {
        toast.error(t("home.searchFailed", { defaultValue: "Search failed. Please try again." }));
      }
    } catch {
      toast.error(t("home.searchFailed", { defaultValue: "Search failed. Please try again." }));
    } finally {
      setSearching(false);
    }
  };

  const toggleVoice = async () => {
    try {
      const voiceService = (await import("@/lib/voiceService")).default;
      if (!recording) {
        await voiceService.startRecording();
        setRecording(true);
        return;
      }
      setRecording(false);
      setProcessingVoice(true);
      const blob = await voiceService.stopRecording();
      const heard = await voiceService.speechToText(blob, language);
      if (!heard) {
        setProcessingVoice(false);
        toast.error(t("home.voiceNotUnderstood", { defaultValue: "Could not understand. Please try again." }));
        return;
      }
      setQuery(heard);
      let english = heard;
      if (language !== "en") {
        try {
          const tr: any = await apiClient.post("/voice/translate", { text: heard, targetLanguage: "en" });
          english = tr.data?.text || tr?.data?.data?.text || heard;
        } catch {
          /* search with the original words */
        }
      }
      setProcessingVoice(false);
      await runSearch(english, heard);
    } catch (error: any) {
      setRecording(false);
      setProcessingVoice(false);
      toast.error(error?.message || t("home.voiceFailed", { defaultValue: "Voice search failed. Please type instead." }));
    }
  };

  const voiceStatus = recording
    ? t("home.listening", { defaultValue: "Listening… say the medicine name, then tap stop." })
    : processingVoice
      ? t("home.understanding", { defaultValue: "Understanding what you said…" })
      : "";

  return (
    <section aria-label={t("common.search", { defaultValue: "Search medicines" })} className="px-4">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          runSearch();
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!e.target.value) setShowResults(false);
            }}
            onFocus={() => query.length >= 2 && setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setShowSuggestions(false);
                setShowResults(false);
              }
            }}
            placeholder={t("common.search", { defaultValue: "Search medicines..." })}
            aria-label={t("common.search", { defaultValue: "Search medicines" })}
            aria-autocomplete="list"
            aria-expanded={showSuggestions && suggestions.length > 0}
            className="h-14 w-full rounded-xl border-[1.5px] border-foreground/85 bg-card pl-12 pr-4 text-[1.0625rem] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 [&::-webkit-search-cancel-button]:hidden"
          />
          {showSuggestions && suggestions.length > 0 && !showResults && (
            <ul role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border bg-popover shadow-[0_16px_40px_-16px_hsl(24_30%_10%/0.4)]">
              {suggestions.map((s) => (
                <li key={s} role="option" aria-selected="false">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setQuery(s);
                      runSearch(s);
                    }}
                    className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-[1rem] hover:bg-muted"
                  >
                    <Search className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          onClick={toggleVoice}
          disabled={processingVoice}
          aria-pressed={recording}
          aria-label={recording ? t("home.stopListening", { defaultValue: "Stop listening" }) : t("home.searchByVoice", { defaultValue: "Search by voice" })}
          className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl transition-colors disabled:opacity-70 ${
            recording ? "animate-voice bg-primary text-primary-foreground" : "bg-foreground text-background hover:bg-foreground/85"
          }`}
        >
          {processingVoice ? (
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          ) : recording ? (
            <Square className="h-5 w-5 fill-current" aria-hidden="true" />
          ) : (
            <Mic className="h-6 w-6" aria-hidden="true" />
          )}
        </button>
      </form>

      <p aria-live="polite" className={`text-[0.95rem] font-medium text-primary ${voiceStatus ? "mt-2" : "sr-only"}`}>
        {voiceStatus}
      </p>

      {showResults && (
        <div className="sheet mt-3 overflow-hidden">
          <div className="flex items-center justify-between border-b px-4 py-2">
            <h2 className="text-[0.95rem] font-bold">
              {searching
                ? t("home.searching", { defaultValue: "Searching…" })
                : t("home.resultsFor", { query: lastQuery, defaultValue: "Results for “{{query}}”" })}
            </h2>
            <button
              type="button"
              onClick={() => setShowResults(false)}
              aria-label={t("common.close", { defaultValue: "Close results" })}
              className="tap -mr-3 grid place-items-center rounded-full hover:bg-muted"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {searching ? (
            <div className="space-y-2 p-4" aria-hidden="true">
              <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            </div>
          ) : results.length > 0 ? (
            <ul>
              {results.map((m) => (
                <li key={m._id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/medicines/${m._id}`)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[1.0625rem] font-bold">{m.name}</span>
                      {m.genericName && <span className="block text-[0.9rem] text-muted-foreground">{m.genericName}</span>}
                      {m.description && <span className="mt-0.5 line-clamp-2 block text-[0.9rem] leading-snug">{m.description}</span>}
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        {m.category && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[0.8rem] font-semibold capitalize">{m.category}</span>
                        )}
                        {m.isPrescriptionRequired && (
                          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.8rem] font-semibold text-primary">
                            {t("medicine.prescription", { defaultValue: "Prescription" })}
                          </span>
                        )}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-5 text-[1rem] text-muted-foreground">
              {t("home.noResultsFor", { query: lastQuery, defaultValue: "No medicine found for “{{query}}”. Check the spelling or scan the strip." })}
            </p>
          )}
        </div>
      )}
    </section>
  );
};

export default MedicineSearch;

/** Sarvam bulbul:v3 voices offered for read-aloud, with a default per language. */
export const DEFAULT_VOICE_BY_LANGUAGE: Record<string, string> = {
  en: "ishita",
  hi: "priya",
  bn: "roopa",
  ta: "ishita",
  te: "neha",
  kn: "neha",
  mr: "priya",
  gu: "priya",
};

export const SPEAKER_OPTIONS = [
  { value: "ishita", label: "Ishita · Female" },
  { value: "priya", label: "Priya · Female" },
  { value: "neha", label: "Neha · Female" },
  { value: "roopa", label: "Roopa · Female" },
  { value: "ritu", label: "Ritu · Female" },
  { value: "shubh", label: "Shubh · Male" },
  { value: "ratan", label: "Ratan · Male" },
  { value: "aditya", label: "Aditya · Male" },
];

const VALID = new Set(SPEAKER_OPTIONS.map((o) => o.value));

export const getDefaultVoice = (lang: string) => DEFAULT_VOICE_BY_LANGUAGE[lang.split("-")[0]] || "ishita";

/** Stored choice for this language, ignoring names from retired voice models. */
export const getStoredVoice = (lang: string) => {
  if (typeof window === "undefined") return getDefaultVoice(lang);
  const stored = localStorage.getItem(`voice_preference_${lang}`);
  return stored && VALID.has(stored) ? stored : getDefaultVoice(lang);
};

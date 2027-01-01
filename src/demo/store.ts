/**
 * Browser-side replacement for the MongoDB collections the backend used
 * (users, OTPs, reminders and the medicine cache). Persisted in localStorage,
 * so a visitor's data survives reloads but never leaves their browser.
 */
import seedMedicines from "./data/medicines.json";
import seedSymptoms from "./data/symptoms.json";

const DB_KEY = "sv-demo-db";
const DB_VERSION = 1;

export type Doc = Record<string, any> & { _id: string };

export interface DemoDB {
  version: number;
  users: Doc[];
  reminders: Doc[];
  medicines: Doc[];
  /** Localized medicine documents keyed by `${id}:${lang}`. */
  medicineL10n: Record<string, Doc>;
  /** Search strings already resolved to a cached medicine id. */
  medicineAliases: Record<string, string>;
  otps: { phone: string; code: string; expiresAt: number; attempts: number }[];
}

/** 24-hex id, shaped like a MongoDB ObjectId so existing code treats it the same. */
export const newId = () => {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};

export const nowIso = () => new Date().toISOString();

export const GUEST_PHONE = "+919000000000";

function guestSeed(): Pick<DemoDB, "users" | "reminders"> {
  const created = nowIso();
  const guestId = newId();
  const user: Doc = {
    _id: guestId,
    name: "Guest",
    email: "",
    phone: GUEST_PHONE,
    gender: "prefer-not-to-say",
    isPhoneVerified: true,
    medicalHistory: [{ condition: "Seasonal allergies", notes: "Sample entry" }],
    allergies: [{ allergen: "Penicillin", severity: "moderate", notes: "Sample entry" }],
    preferences: {
      theme: "light",
      language: "en",
      notifications: { reminders: true, healthTips: true, updates: false },
    },
    searchHistory: [],
    isActive: true,
    lastLogin: created,
    createdAt: created,
    updatedAt: created,
  };

  const reminder = (medicineName: string, fields: Record<string, any>): Doc => ({
    _id: newId(),
    user: guestId,
    medicineName,
    type: "tablet",
    dosage: "",
    times: ["09:00"],
    frequency: "daily",
    selectedDays: [],
    startDate: created,
    instruction: "none",
    isActive: true,
    notificationIds: [Math.floor(Math.random() * 1_000_000)],
    completedDoses: [],
    missedDoses: [],
    snoozedUntil: null,
    snoozeCount: 0,
    lastInteraction: null,
    createdAt: created,
    updatedAt: created,
    ...fields,
  });

  return {
    users: [user],
    reminders: [
      reminder("Paracetamol", {
        dosage: "500mg",
        times: ["09:00", "21:00"],
        instruction: "after_food",
        notificationIds: [Math.floor(Math.random() * 1_000_000), Math.floor(Math.random() * 1_000_000)],
      }),
      reminder("Vitamin D3", { dosage: "1 capsule", times: ["08:00"], instruction: "with_food" }),
    ],
  };
}

function freshDb(): DemoDB {
  const { users, reminders } = guestSeed();
  return {
    version: DB_VERSION,
    users,
    reminders,
    medicines: structuredClone(seedMedicines as Doc[]),
    medicineL10n: {},
    medicineAliases: {},
    otps: [],
  };
}

let cache: DemoDB | null = null;

export function db(): DemoDB {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(DB_KEY);
    const parsed = raw ? (JSON.parse(raw) as DemoDB) : null;
    cache = parsed && parsed.version === DB_VERSION ? parsed : freshDb();
  } catch {
    cache = freshDb();
  }
  return cache;
}

export function save() {
  if (!cache) return;
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(cache));
  } catch (err) {
    // Quota exceeded: drop the translation cache, which can always be refetched.
    cache.medicineL10n = {};
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(cache));
    } catch {
      console.warn("Demo data could not be saved", err);
    }
  }
}

/** Wipes everything the demo stored and starts over with the sample guest. */
export function resetDemoData() {
  cache = freshDb();
  save();
}

export const symptoms = () => seedSymptoms as Doc[];

export const guestUser = () => db().users.find((u) => u.phone === GUEST_PHONE) || null;

/** Ensures the sample guest exists (it can be missing only after storage is edited by hand). */
export function ensureGuest(): Doc {
  const existing = guestUser();
  if (existing) return existing;
  const { users, reminders } = guestSeed();
  db().users.push(...users);
  db().reminders.push(...reminders);
  save();
  return users[0];
}

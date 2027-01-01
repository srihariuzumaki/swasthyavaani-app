/**
 * In-browser implementation of the Swasthya Vaani REST API for the web build.
 *
 * Mirrors the request/response shapes of backend/src/routes/*.js so the pages
 * work unchanged. Stateful routes (auth, users, reminders, symptoms) are served
 * from localStorage; medicine lookup, OCR, AI analysis and translation go to
 * the serverless API, with local fallbacks when it is unavailable.
 */
import { toast } from "sonner";
import { callServer, ServerError } from "./server";
import { db, save, newId, nowIso, symptoms, ensureGuest, type Doc } from "./store";

class ApiError extends Error {}
const fail = (message: string): never => {
  throw new ApiError(message);
};
const ok = (data?: any, message?: string) => ({ status: "success", ...(message ? { message } : {}), ...(data !== undefined ? { data } : {}) });

const TIME_RE = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
const PHONE_RE = /^\+?[1-9]\d{1,14}$/;
const OTP_TTL_MS = 10 * 60 * 1000;

// ---------------------------------------------------------------- session

let token: string | null = null;
export const setDemoToken = (value: string | null) => {
  token = value;
};

function currentUser(): Doc {
  const id = token?.startsWith("demo.") ? token.slice(5) : null;
  const user = id ? db().users.find((u) => u._id === id) : null;
  if (!user) fail("Not authorized, please log in again");
  return user!;
}

export function guestSession() {
  const user = ensureGuest();
  user.lastLogin = nowIso();
  save();
  return { user: publicUser(user), token: `demo.${user._id}` };
}

const publicUser = (user: Doc) => structuredClone(user);

// ---------------------------------------------------------------- auth

function issueOtp(phone: string) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const store = db();
  store.otps = store.otps.filter((o) => o.phone !== phone);
  store.otps.push({ phone, code, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 });
  save();
  // Stands in for the SMS that Twilio sends in the real app.
  toast.info(`SMS to ${phone}`, {
    description: `Your Swasthya Vaani verification code is ${code}. (Demo: no real SMS is sent.)`,
    duration: 60_000,
  });
}

function sendOtp(body: any) {
  if (!PHONE_RE.test(body?.phone || "")) fail("Please provide a valid phone number");
  issueOtp(body.phone);
  return ok({ phone: body.phone, expiresIn: OTP_TTL_MS / 1000 }, "OTP sent successfully");
}

function verifyOtp(body: any) {
  const { phone, otp, name, dateOfBirth, gender } = body || {};
  if (!PHONE_RE.test(phone || "")) fail("Please provide a valid phone number");
  if (!/^\d{6}$/.test(otp || "")) fail("OTP must be 6 digits");

  const store = db();
  let user = store.users.find((u) => u.phone === phone);
  if (!user && !name) fail("Name is required for new user registration");

  const entry = store.otps.find((o) => o.phone === phone);
  if (!entry || entry.expiresAt < Date.now()) fail("OTP has expired. Please request a new one.");
  if (entry!.code !== otp) {
    entry!.attempts += 1;
    if (entry!.attempts >= 3) store.otps = store.otps.filter((o) => o !== entry);
    save();
    fail(entry!.attempts >= 3 ? "Too many failed attempts. Please request a new OTP." : "Invalid OTP");
  }
  store.otps = store.otps.filter((o) => o !== entry);

  const now = nowIso();
  if (!user) {
    user = {
      _id: newId(),
      name: String(name).trim().slice(0, 50),
      email: "",
      phone,
      dateOfBirth,
      gender,
      isPhoneVerified: true,
      medicalHistory: [],
      allergies: [],
      preferences: { theme: "light", language: "en", notifications: { reminders: true, healthTips: true, updates: true } },
      searchHistory: [],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(user);
  }
  user.lastLogin = now;
  save();
  return ok({ user: publicUser(user), token: `demo.${user._id}` }, "Login successful");
}

// ---------------------------------------------------------------- users

function updateUser(mutator: (user: Doc) => void) {
  const user = currentUser();
  mutator(user);
  user.updatedAt = nowIso();
  save();
  return ok({ user: publicUser(user) });
}

// ---------------------------------------------------------------- reminders

const REMINDER_FIELDS = ["medicineName", "type", "dosage", "times", "frequency", "selectedDays", "startDate", "endDate", "instruction", "notificationIds", "isActive"];

function validateReminder(body: any, partial: boolean) {
  if (!partial || body.medicineName !== undefined) {
    const name = String(body.medicineName || "").trim();
    if (!name) fail("Medicine name is required");
    if (name.length > 100) fail("Medicine name cannot be more than 100 characters");
  }
  if (!partial || body.times !== undefined) {
    if (!Array.isArray(body.times) || body.times.length === 0) fail("At least one time is required");
    if (body.times.some((t: string) => !TIME_RE.test(t))) fail("Please provide a valid time format (HH:MM)");
  }
  if ((!partial || body.frequency !== undefined) && !["daily", "weekly", "once", "custom"].includes(body.frequency)) {
    fail("Invalid frequency value");
  }
}

const pick = (body: any) => Object.fromEntries(REMINDER_FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

function findReminder(id: string) {
  const user = currentUser();
  const reminder = db().reminders.find((r) => r._id === id && r.user === user._id);
  if (!reminder) fail("Reminder not found");
  return reminder!;
}

function touch(reminder: Doc) {
  reminder.updatedAt = nowIso();
  save();
  return reminder;
}

// ---------------------------------------------------------------- medicines

export const BRAND_TO_GENERIC: Record<string, string> = {
  crocin: "paracetamol",
  dolo: "paracetamol",
  calpol: "paracetamol",
  panadol: "paracetamol",
  brufen: "ibuprofen",
  advil: "ibuprofen",
  combiflam: "ibuprofen",
  cetzine: "cetirizine",
  okacet: "cetirizine",
  zyrtec: "cetirizine",
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9ऀ-෿ ]+/g, " ").replace(/\s+/g, " ").trim();

function findCachedByName(name: string) {
  const n = norm(name);
  return db().medicines.find((m) => norm(m.name) === n);
}

/** Saves a medicine returned by the server, reusing the cached document if it already exists. */
function upsertMedicine(record: Doc | Record<string, any>, alias?: string) {
  const store = db();
  let medicine = findCachedByName(record.name);
  if (!medicine) {
    medicine = { ...record, _id: newId(), isActive: true, createdAt: nowIso() } as Doc;
    store.medicines.push(medicine);
  }
  if (alias) store.medicineAliases[norm(alias)] = medicine._id;
  save();
  return medicine;
}

function rememberL10n(medicine: Doc, lang: string, localized: any) {
  if (lang === "en" || !localized) return;
  db().medicineL10n[`${medicine._id}:${lang}`] = { ...localized, _id: medicine._id };
  save();
}

async function localized(medicine: Doc, lang: string): Promise<Doc> {
  if (lang === "en") return medicine;
  const cached = db().medicineL10n[`${medicine._id}:${lang}`];
  if (cached) return cached;
  try {
    const res = await callServer("POST", "/medicines/localize", { medicine, lang });
    rememberL10n(medicine, lang, res.data.medicine);
    return { ...res.data.medicine, _id: medicine._id };
  } catch {
    return medicine; // English is better than nothing
  }
}

/** Offline search over cached medicines, used when the lookup service is unreachable. */
function localMedicineSearch(query: string) {
  const q = norm(query);
  const generic = Object.entries(BRAND_TO_GENERIC).find(([brand]) => q.includes(brand))?.[1];
  return db().medicines.filter((m) => {
    const haystack = norm([m.name, m.genericName, ...(m.searchKeywords || []), ...(m.indications || [])].join(" "));
    return haystack.includes(q) || (generic ? haystack.includes(generic) : false);
  });
}

const page = (medicines: Doc[]) => ({
  medicines,
  pagination: { currentPage: 1, totalPages: 1, totalMedicines: medicines.length, hasNext: false, hasPrev: false },
});

async function searchMedicines(query: Record<string, string>) {
  const lang = query.lang || "en";
  const search = (query.search || "").trim();

  if (!search) {
    const list = db().medicines.filter((m) => !query.category || m.category === query.category);
    return ok(page(await Promise.all(list.map((m) => localized(m, lang)))));
  }

  const aliasId = db().medicineAliases[norm(search)];
  const known = aliasId ? db().medicines.find((m) => m._id === aliasId) : findCachedByName(search);
  if (known) return ok(page([await localized(known, lang)]));

  try {
    const res = await callServer("POST", "/medicines/lookup", { name: search, lang });
    const medicine = upsertMedicine(res.data.medicine, search);
    rememberL10n(medicine, lang, res.data.localized);
    return ok(page([{ ...(lang === "en" ? medicine : res.data.localized), _id: medicine._id }]));
  } catch (err) {
    if (err instanceof ServerError && err.status === 404) return ok(page([]));
    const matches = localMedicineSearch(search);
    return ok(page(await Promise.all(matches.map((m) => localized(m, lang)))));
  }
}

async function suggestions(query: Record<string, string>) {
  const q = (query.query || "").trim();
  if (q.length < 2) return ok({ suggestions: [] });
  try {
    const res = await callServer("GET", `/medicines/suggestions?query=${encodeURIComponent(q)}`);
    if (res.data.suggestions?.length) return res;
  } catch {
    /* fall through to local names */
  }
  const n = norm(q);
  const local = [...db().medicines.map((m) => m.name), ...Object.keys(BRAND_TO_GENERIC)]
    .filter((name) => norm(name).startsWith(n))
    .map((name) => name.charAt(0).toUpperCase() + name.slice(1));
  return ok({ suggestions: [...new Set(local)].slice(0, 10) });
}

async function getMedicine(id: string, query: Record<string, string>) {
  const medicine = db().medicines.find((m) => m._id === id && m.isActive !== false);
  if (!medicine) fail("Medicine not found");
  return ok({ medicine: await localized(medicine!, query.lang || "en") });
}

/** Shrinks camera photos before upload; the serverless body limit is ~4.5 MB. */
async function downscale(base64: string, maxSide = 1600): Promise<string> {
  try {
    const img = new Image();
    img.src = `data:image/jpeg;base64,${base64}`;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    if (scale === 1 && base64.length < 1_500_000) return base64;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
  } catch {
    return base64;
  }
}

async function scanMedicine(body: any) {
  if (!body?.image) fail("Image data is required");
  const language = body.language || "en";
  const image = await downscale(body.image);

  let res: any;
  try {
    res = await callServer("POST", "/medicines/scan", { ...body, image, language });
  } catch (err) {
    if (!(err instanceof ServerError) || (err.code !== "OCR_UNAVAILABLE" && err.status !== 0)) throw new ApiError((err as Error).message);
    // The server can't read labels (no Gemini key or offline): read it in the browser instead.
    const { scanLabelInBrowser } = await import("./ocr");
    res = await scanLabelInBrowser(image, language);
  }

  const medicine = upsertMedicine(res.data.medicine, res.data.extractedName);
  rememberL10n(medicine, language, res.data.localized);
  const shown = language === "en" ? medicine : { ...res.data.localized, _id: medicine._id };
  return ok({
    medicine: shown,
    source: res.data.source,
    confidence: res.data.confidence,
    extractedName: res.data.extractedName,
    ...(res.data.structuredData ? { structuredData: res.data.structuredData } : {}),
  });
}

/** Used by the browser OCR fallback to resolve a candidate name. */
export async function lookupMedicineRecord(name: string, lang: string) {
  const cached = findCachedByName(name) || localMedicineSearch(name)[0];
  if (cached) return { medicine: cached, localized: await localized(cached, lang) };
  const res = await callServer("POST", "/medicines/lookup", { name, lang });
  return res.data as { medicine: Doc; localized: Doc };
}

// ---------------------------------------------------------------- symptoms

function populatedSymptoms(): Doc[] {
  const medicines = db().medicines;
  return symptoms()
    .filter((s) => s.isActive !== false)
    .map((s) => ({
      ...s,
      suggestedMedicines: (s.suggestedMedicines || []).map((sm: any) => {
        const m = medicines.find((med) => med._id === sm.medicine);
        return { ...sm, medicine: m ? { _id: m._id, name: m.name, genericName: m.genericName, category: m.category, description: m.description, dosage: m.dosage } : null };
      }),
      relatedSymptoms: [],
    }));
}

function listSymptoms(query: Record<string, string>) {
  const limit = Math.min(parseInt(query.limit, 10) || 20, 100);
  const pageNo = Math.max(parseInt(query.page, 10) || 1, 1);
  const q = norm(query.search || "");
  const all = populatedSymptoms()
    .filter((s) => !query.category || s.category === query.category)
    .filter((s) => !query.severity || s.severity === query.severity)
    .filter((s) => !q || norm([s.name, s.description, ...(s.searchKeywords || [])].join(" ")).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const items = all.slice((pageNo - 1) * limit, pageNo * limit);
  return ok({
    symptoms: items,
    pagination: { currentPage: pageNo, totalPages: Math.ceil(all.length / limit), totalSymptoms: all.length, hasNext: pageNo * limit < all.length, hasPrev: pageNo > 1 },
  });
}

/** Translates several lists in one request; returns the originals if translation fails. */
async function translateLists(lists: string[][], language: string): Promise<string[][]> {
  if (language === "en") return lists;
  const flat = lists.flat();
  if (!flat.length) return lists;
  try {
    const res = await callServer("POST", "/translate/list", { texts: flat, language });
    const out: string[] = res.data.texts;
    if (!Array.isArray(out) || out.length !== flat.length) return lists;
    let i = 0;
    return lists.map((list) => list.map(() => out[i++]));
  } catch {
    return lists;
  }
}

async function checkSymptoms(body: any) {
  const ids: string[] = Array.isArray(body?.symptoms) ? body.symptoms : [];
  if (!ids.length) fail("At least one symptom is required");
  const language = body.language || "en";
  const details = populatedSymptoms().filter((s) => ids.includes(s._id));
  if (!details.length) fail("No symptoms found");

  const medicines = details
    .flatMap((s) => s.suggestedMedicines || [])
    .filter((m: any) => m?.medicine?._id)
    .filter((m: any, i: number, all: any[]) => all.findIndex((x) => x.medicine._id === m.medicine._id) === i)
    .map((m: any) => structuredClone(m));
  const remedies = [...new Set(details.flatMap((s) => s.homeRemedies || []))] as string[];
  const warnings = [...new Set(details.flatMap((s) => s.whenToSeeDoctor || []))] as string[];

  const [tRemedies, tWarnings, tDescriptions, tDosages, tNotes] = await translateLists(
    [remedies, warnings, medicines.map((m: any) => m.medicine.description || ""), medicines.map((m: any) => m.dosage || ""), medicines.map((m: any) => m.notes || "")],
    language,
  );
  medicines.forEach((m: any, i: number) => {
    if (m.medicine.description) m.medicine.description = tDescriptions[i];
    if (m.dosage) m.dosage = tDosages[i];
    if (m.notes) m.notes = tNotes[i];
  });

  return ok({ symptoms: details, suggestions: { medicines, homeRemedies: tRemedies, warnings: tWarnings } });
}

/** Keyword match against the symptom library, used when Gemini isn't available. */
async function analyzeLocally(text: string, language: string) {
  const q = ` ${norm(text)} `;
  const scored = populatedSymptoms()
    .map((s) => {
      const terms = [s.name, ...(s.searchKeywords || []), ...Object.values(s.translations || {}).map((t: any) => t?.name)].filter(Boolean).map(norm);
      return { s, score: terms.filter((t) => t.length > 2 && q.includes(t)).length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.s);

  const result = scored.length
    ? {
        symptomName: scored.map((s) => s.name).join(" + "),
        description: scored.map((s) => s.description).join(" "),
        suggestedMedicines: scored
          .flatMap((s) => s.suggestedMedicines)
          .filter((m: any) => m?.medicine)
          .map((m: any) => ({ name: m.medicine.name, dosage: m.dosage, notes: m.notes || "" })),
        homeRemedies: [...new Set(scored.flatMap((s) => s.homeRemedies || []))],
        whenToSeeDoctor: [...new Set(scored.flatMap((s) => s.whenToSeeDoctor || []))],
      }
    : {
        symptomName: text.slice(0, 60),
        description: "This description didn't match a symptom in the offline library. General guidance is shown below; please consult a doctor for advice specific to you.",
        suggestedMedicines: [],
        homeRemedies: ["Rest and stay hydrated", "Monitor how your symptoms change over the next day"],
        whenToSeeDoctor: ["Symptoms are severe or getting worse", "Symptoms last more than 2-3 days", "You have difficulty breathing, chest pain or confusion"],
      };

  if (language !== "en") {
    const [[name, description], meds, remedies, warnings] = await translateLists(
      [[result.symptomName, result.description], result.suggestedMedicines.map((m) => `${m.dosage}`), result.homeRemedies as string[], result.whenToSeeDoctor as string[]],
      language,
    );
    Object.assign(result, { symptomName: name, description, homeRemedies: remedies, whenToSeeDoctor: warnings });
    result.suggestedMedicines.forEach((m, i) => (m.dosage = meds[i]));
  }
  return result;
}

async function analyzeSymptom(body: any) {
  const text = String(body?.symptomText || "").trim();
  if (text.length < 3 || text.length > 500) fail("Symptom description must be between 3 and 500 characters");
  const language = body.language || "en";
  try {
    const res = await callServer("POST", "/symptoms/analyze", { symptomText: text, language });
    return ok(res.data);
  } catch {
    return ok(await analyzeLocally(text, language));
  }
}

// ---------------------------------------------------------------- router

type Handler = (ctx: { params: string[]; query: Record<string, string>; body: any }) => any;

const routes: [string, RegExp, Handler][] = [
  ["POST", /^\/auth\/send-otp$/, ({ body }) => sendOtp(body)],
  ["POST", /^\/auth\/resend-otp$/, ({ body }) => sendOtp(body)],
  ["POST", /^\/auth\/verify-otp$/, ({ body }) => verifyOtp(body)],

  ["GET", /^\/users\/profile$/, () => ok({ user: publicUser(currentUser()) })],
  [
    "PUT",
    /^\/users\/profile$/,
    ({ body }) =>
      updateUser((u) => {
        for (const key of ["name", "phone", "dateOfBirth", "gender", "email"]) if (body[key] !== undefined) u[key] = body[key];
      }),
  ],
  ["PUT", /^\/users\/preferences$/, ({ body }) => updateUser((u) => (u.preferences = { ...u.preferences, ...body, notifications: { ...u.preferences?.notifications, ...body.notifications } }))],
  ["POST", /^\/users\/medical-history$/, ({ body }) => updateUser((u) => (u.medicalHistory = [...(u.medicalHistory || []), body]))],
  ["DELETE", /^\/users\/medical-history\/(\d+)$/, ({ params }) => updateUser((u) => u.medicalHistory?.splice(Number(params[0]), 1))],
  ["POST", /^\/users\/allergies$/, ({ body }) => updateUser((u) => (u.allergies = [...(u.allergies || []), body]))],
  ["DELETE", /^\/users\/allergies\/(\d+)$/, ({ params }) => updateUser((u) => u.allergies?.splice(Number(params[0]), 1))],
  [
    "POST",
    /^\/users\/search-history$/,
    ({ body }) => {
      if (!body?.query) fail("Search query is required");
      updateUser((u) => {
        const entry = { query: body.query, type: body.type, resultCount: body.resultCount || 0, timestamp: nowIso(), ...(body.medicineId ? { medicine: body.medicineId } : {}) };
        u.searchHistory = [entry, ...(u.searchHistory || [])].slice(0, 50);
      });
      return ok(undefined, "Search history saved");
    },
  ],

  [
    "GET",
    /^\/reminders$/,
    ({ query }) => {
      const user = currentUser();
      const reminders = db()
        .reminders.filter((r) => r.user === user._id && (query.active === undefined || r.isActive === (query.active === "true")))
        .sort((a, b) => (a.times?.[0] || "").localeCompare(b.times?.[0] || "") || b.createdAt.localeCompare(a.createdAt));
      return ok({ reminders: structuredClone(reminders) });
    },
  ],
  ["GET", /^\/reminders\/([a-f0-9]+)$/, ({ params }) => ok({ reminder: structuredClone(findReminder(params[0])) })],
  [
    "POST",
    /^\/reminders$/,
    ({ body }) => {
      validateReminder(body, false);
      const user = currentUser();
      const now = nowIso();
      const reminder: Doc = {
        _id: newId(),
        user: user._id,
        type: "tablet",
        dosage: "",
        selectedDays: [],
        startDate: now,
        instruction: "none",
        isActive: true,
        notificationIds: [],
        ...pick(body),
        medicineName: String(body.medicineName).trim(),
        completedDoses: [],
        missedDoses: [],
        snoozedUntil: null,
        snoozeCount: 0,
        lastInteraction: null,
        createdAt: now,
        updatedAt: now,
      };
      db().reminders.push(reminder);
      save();
      return ok({ reminder: structuredClone(reminder) }, "Reminder created successfully");
    },
  ],
  [
    "PUT",
    /^\/reminders\/([a-f0-9]+)$/,
    ({ params, body }) => {
      validateReminder(body, true);
      const reminder = findReminder(params[0]);
      Object.assign(reminder, pick(body));
      return ok({ reminder: structuredClone(touch(reminder)) }, "Reminder updated successfully");
    },
  ],
  [
    "DELETE",
    /^\/reminders\/([a-f0-9]+)$/,
    ({ params }) => {
      const reminder = findReminder(params[0]);
      db().reminders = db().reminders.filter((r) => r !== reminder);
      save();
      return ok(undefined, "Reminder deleted successfully");
    },
  ],
  [
    "POST",
    /^\/reminders\/([a-f0-9]+)\/complete$/,
    ({ params, body }) => {
      if (!body?.date || Number.isNaN(Date.parse(body.date))) fail("Please provide a valid date");
      if (!TIME_RE.test(body.time || "")) fail("Please provide a valid time format (HH:MM)");
      const reminder = findReminder(params[0]);
      reminder.completedDoses.push({ date: new Date(body.date).toISOString(), time: body.time, notes: body.notes, completedAt: nowIso() });
      return ok({ reminder: structuredClone(touch(reminder)) }, "Dose marked as completed");
    },
  ],
  [
    "POST",
    /^\/reminders\/([a-f0-9]+)\/miss$/,
    ({ params, body }) => {
      if (!body?.date || Number.isNaN(Date.parse(body.date))) fail("Please provide a valid date");
      if (!TIME_RE.test(body.time || "")) fail("Please provide a valid time format (HH:MM)");
      const reminder = findReminder(params[0]);
      reminder.missedDoses.push({ date: new Date(body.date).toISOString(), time: body.time, reason: body.reason, missedAt: nowIso() });
      return ok({ reminder: structuredClone(touch(reminder)) }, "Dose marked as missed");
    },
  ],
  [
    "PUT",
    /^\/reminders\/([a-f0-9]+)\/toggle$/,
    ({ params, body }) => {
      const reminder = findReminder(params[0]);
      reminder.isActive = Boolean(body?.isActive);
      return ok({ reminder: structuredClone(touch(reminder)) }, `Reminder ${reminder.isActive ? "activated" : "deactivated"}`);
    },
  ],
  [
    "POST",
    /^\/reminders\/([a-f0-9]+)\/snooze$/,
    ({ params, body }) => {
      const duration = Number(body?.duration);
      if (!Number.isInteger(duration) || duration < 1 || duration > 120) fail("Duration must be between 1 and 120 minutes");
      const reminder = findReminder(params[0]);
      const snoozedUntil = new Date(Date.now() + duration * 60_000).toISOString();
      Object.assign(reminder, { snoozedUntil, lastInteraction: nowIso(), snoozeCount: (reminder.snoozeCount || 0) + 1 });
      return ok({ reminder: structuredClone(touch(reminder)), snoozedUntil }, `Reminder snoozed for ${duration} minutes`);
    },
  ],
  [
    "POST",
    /^\/reminders\/([a-f0-9]+)\/quick-complete$/,
    ({ params, body }) => {
      if (!TIME_RE.test(body?.time || "")) fail("Please provide a valid time format (HH:MM)");
      const reminder = findReminder(params[0]);
      const today = new Date().toISOString().split("T")[0];
      reminder.completedDoses.push({ date: new Date(today).toISOString(), time: body.time, completedAt: nowIso() });
      Object.assign(reminder, { lastInteraction: nowIso(), snoozedUntil: null });
      return ok({ reminder: structuredClone(touch(reminder)) }, "Dose marked as taken");
    },
  ],

  ["GET", /^\/medicines$/, ({ query }) => searchMedicines(query)],
  ["GET", /^\/medicines\/suggestions$/, ({ query }) => suggestions(query)],
  ["GET", /^\/medicines\/popular$/, ({ query }) => ok({ medicines: db().medicines.slice(0, parseInt(query.limit, 10) || 10) })],
  ["GET", /^\/medicines\/categories\/list$/, () => ok({ categories: [...new Set(db().medicines.map((m) => m.category))] })],
  ["POST", /^\/medicines\/scan$/, ({ body }) => scanMedicine(body)],
  ["GET", /^\/medicines\/([a-f0-9]{24})$/, ({ params, query }) => getMedicine(params[0], query)],

  ["GET", /^\/symptoms$/, ({ query }) => listSymptoms(query)],
  ["GET", /^\/symptoms\/common$/, ({ query }) => ok({ symptoms: populatedSymptoms().slice(0, parseInt(query.limit, 10) || 10) })],
  ["GET", /^\/symptoms\/categories\/list$/, () => ok({ categories: [...new Set(symptoms().map((s) => s.category))] })],
  ["POST", /^\/symptoms\/check$/, ({ body }) => checkSymptoms(body)],
  ["POST", /^\/symptoms\/analyze$/, ({ body }) => analyzeSymptom(body)],
  [
    "GET",
    /^\/symptoms\/([a-f0-9]{24})$/,
    ({ params }) => {
      const symptom = populatedSymptoms().find((s) => s._id === params[0]);
      if (!symptom) fail("Symptom not found");
      return ok({ symptom });
    },
  ],

  [
    "POST",
    /^\/voice\/translate$/,
    async ({ body }) => {
      try {
        return await callServer("POST", "/voice/translate", body);
      } catch {
        return ok({ text: body?.text, targetLanguage: body?.targetLanguage || "en" });
      }
    },
  ],
];

/** Entry point used by ApiClient.request in the web build. */
export async function handleDemoRequest(endpoint: string, options: RequestInit = {}): Promise<any> {
  const method = (options.method || "GET").toUpperCase();
  const url = new URL(endpoint, "http://demo.local");
  const query = Object.fromEntries(url.searchParams);
  const body = typeof options.body === "string" ? JSON.parse(options.body || "null") : options.body;

  for (const [m, pattern, handler] of routes) {
    if (m !== method) continue;
    const match = url.pathname.match(pattern);
    if (!match) continue;
    try {
      return await handler({ params: match.slice(1), query, body: body || {} });
    } catch (err) {
      // ApiClient surfaces failures as thrown Errors carrying the server message.
      throw err instanceof Error ? err : new Error("Request failed");
    }
  }
  throw new Error(`Route ${method} ${url.pathname} not found`);
}

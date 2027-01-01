/**
 * Stateless API for the browser version of Swasthya Vaani.
 *
 * The original Express backend needs MongoDB for users, OTPs, reminders and the
 * medicine cache. In the web build that state lives in the visitor's browser
 * (see src/demo/), so this function only exposes the parts that need a server:
 * medicine lookup (RxNav + Gemini), label OCR (Gemini Vision), symptom AI,
 * translation and Sarvam voice. It reuses the backend's own modules unchanged.
 *
 * Every endpoint degrades gracefully when GEMINI_API_KEY / SARVAM_API_KEY are
 * missing, and the browser falls back to local behaviour in that case.
 */
import {
  fetchComprehensiveMedicineData,
  fetchMedicineTranslation,
  getMedicineSuggestions,
} from '../backend/src/utils/medlinePlusService.js';
import { getTranslatedMedicine } from '../backend/src/utils/medicineTranslations.js';
import { analyzeSymptomWithAI, translateTextArray } from '../backend/src/utils/symptomAI.js';
import { translateText } from '../backend/src/utils/translator.js';
import { speechToText, textToSpeech } from './_lib/voice.js';

const LANGS = ['en', 'hi', 'ta', 'te', 'bn', 'mr', 'gu', 'kn'];
const hasGemini = () => Boolean(process.env.GEMINI_API_KEY);
const hasSarvam = () => Boolean(process.env.SARVAM_API_KEY);

// Best-effort per-instance rate limit, so a single visitor can't drain the API quota.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 40;
const hits = new Map();
function rateLimited(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const str = (v, max, field) => {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, `${field} is required`);
  if (v.length > max) throw new HttpError(413, `${field} is too long`);
  return v.trim();
};
const lang = (v) => (LANGS.includes(v) ? v : 'en');

function normalizeDosage(dosage) {
  if (!dosage || typeof dosage !== 'object' || Array.isArray(dosage)) return dosage;
  const out = { ...dosage };
  for (const key of ['adult', 'pediatric']) {
    if (typeof out[key] === 'string') {
      out[key] = { min: out[key], max: out[key], frequency: 'As prescribed by doctor' };
    }
  }
  return out;
}

// Shape RxNav/Gemini output like a Medicine document, as the routes in
// backend/src/routes/medicines.js did before saving it.
function toMedicineRecord(data) {
  const usage = Array.isArray(data.usage) ? data.usage : data.usage ? [data.usage] : [];
  return {
    name: String(data.name || '').substring(0, 100),
    genericName: String(data.genericName || '').substring(0, 100),
    category: data.category || 'other',
    description: data.description,
    usage: usage.join(', '),
    indications: usage,
    dosage: normalizeDosage(data.dosage),
    sideEffects: data.sideEffects,
    contraindications: data.contraindications,
    interactions: data.interactions,
    warnings: data.warnings,
    ageRestrictions: data.ageRestrictions,
    image: data.image,
    storageInstructions: data.storageInstructions,
    precautions: data.precautions,
    isPrescriptionRequired: data.isPrescriptionRequired || false,
    isActive: true,
  };
}

// Same merge the backend did for non-English requests.
async function localize(medicine, language) {
  if (language === 'en') return medicine;
  const translated = await fetchMedicineTranslation(medicine.name, language);
  if (translated) {
    const usage = Array.isArray(translated.usage) ? translated.usage : [translated.usage];
    return { ...medicine, ...translated, usage, indications: usage };
  }
  return getTranslatedMedicine(medicine, language);
}

const routes = {
  'GET /health': async () => ({ status: 'success', data: { gemini: hasGemini(), sarvam: hasSarvam() } }),

  'GET /medicines/suggestions': async (_body, query) => {
    const q = typeof query.query === 'string' ? query.query.slice(0, 80) : '';
    const limit = Math.min(parseInt(query.limit, 10) || 10, 20);
    const suggestions = q.length >= 2 ? await getMedicineSuggestions(q, limit) : [];
    return { status: 'success', data: { suggestions } };
  },

  // Look up any medicine by name; the browser caches the result as its "database".
  'POST /medicines/lookup': async (body) => {
    const name = str(body.name, 100, 'name');
    const data = await fetchComprehensiveMedicineData(name);
    if (!data || !data.name) throw new HttpError(404, `Could not find medicine information for "${name}"`);
    const record = toMedicineRecord(data);
    return { status: 'success', data: { medicine: record, localized: await localize(record, lang(body.lang)) } };
  },

  'POST /medicines/localize': async (body) => {
    const medicine = body.medicine;
    if (!medicine || typeof medicine.name !== 'string') throw new HttpError(400, 'medicine is required');
    if (JSON.stringify(medicine).length > 50_000) throw new HttpError(413, 'medicine is too large');
    return { status: 'success', data: { medicine: await localize(medicine, lang(body.lang)) } };
  },

  // Port of scanMedicine in backend/src/controllers/medicineController.js, minus the DB write.
  // Label photos go through labelReader (image clean-up + Gemini Vision + fuzzy name matching);
  // candidates are then looked up in order until one resolves to a real medicine.
  'POST /medicines/scan': async (body) => {
    const image = str(body.image, 4_000_000, 'image');
    const language = lang(body.language);
    const typed = typeof body.medicineName === 'string' ? body.medicineName.trim().slice(0, 100) : '';

    let label = null;
    let candidates = typed ? [{ name: typed, source: 'typed', score: 100 }] : [];

    if (!typed) {
      if (!hasGemini()) {
        return { status: 'error', code: 'OCR_UNAVAILABLE', message: 'Label reading is not configured on the server.' };
      }
      const { readMedicineLabel } = await import('../backend/src/utils/labelReader.js');
      try {
        label = await readMedicineLabel(image);
      } catch (err) {
        console.error('Label reading failed:', err.message);
        throw new HttpError(502, 'Could not read the label right now. Please try again, or type the medicine name.');
      }
      candidates = label.candidates;
      if (!candidates.length) {
        throw new HttpError(422, 'Could not find a medicine name on this photo. Try again with the name facing the camera in good light, or type the name.');
      }
    }

    const { looksLikeNonMedicine } = await import('../backend/src/utils/medicineNameMatcher.js');
    let data = null;
    let chosen = null;
    const tried = [];
    for (const candidate of candidates.slice(0, 4)) {
      tried.push(candidate.name);
      try {
        const found = await fetchComprehensiveMedicineData(candidate.name);
        if (found && found.name && !looksLikeNonMedicine(found)) {
          data = found;
          chosen = candidate;
          break;
        }
      } catch (err) {
        console.error(`Lookup failed for "${candidate.name}":`, err.message);
      }
    }
    if (!data) {
      throw new HttpError(404, `Read "${tried[0]}" from the label but could not find that medicine. Please check the name and type it in.`);
    }

    const record = toMedicineRecord(data);
    const result = {
      medicine: record,
      localized: await localize(record, language),
      source: 'comprehensive_api',
      confidence: label ? Math.min(0.99, (label.fields.confidence || 0.6) * (chosen.score / 100) + 0.1) : 0.95,
      extractedName: chosen.name,
    };
    if (label) {
      result.structuredData = {
        scanType: 'label',
        brandName: label.fields.brandName || null,
        genericName: label.fields.genericName || null,
        dosage: label.fields.strength || null,
        expiryDate: label.fields.expiryDate,
        batchNumber: label.fields.batchNumber,
        manufacturer: label.fields.manufacturer,
        ocrEngine: 'gemini-vision',
        imageVariants: label.variants,
        matchedBy: chosen.source,
        candidates: candidates.slice(0, 5).map((c) => c.name),
        ocrConfidence: label.fields.confidence,
        aiValidated: true,
        aiConfidence: label.fields.confidence,
      };
    }
    return { status: 'success', data: result };
  },

  'POST /symptoms/analyze': async (body) => {
    const symptomText = str(body.symptomText, 500, 'symptomText');
    if (!hasGemini()) return { status: 'error', code: 'AI_UNAVAILABLE', message: 'AI analysis is not configured.' };
    const result = await analyzeSymptomWithAI(symptomText, lang(body.language));
    return { status: 'success', data: result.data };
  },

  // Batch translation used by the symptom checker (Gemini, as in the backend).
  'POST /translate/list': async (body) => {
    const texts = Array.isArray(body.texts) ? body.texts.slice(0, 60).map((t) => String(t ?? '').slice(0, 500)) : [];
    const language = lang(body.language);
    if (!texts.length || language === 'en') return { status: 'success', data: { texts } };
    if (!hasGemini()) return { status: 'success', data: { texts: await Promise.all(texts.map((t) => translateText(t, language))) } };
    return { status: 'success', data: { texts: await translateTextArray(texts, language) } };
  },

  'POST /voice/translate': async (body) => {
    const text = str(body.text, 1000, 'text');
    const target = typeof body.targetLanguage === 'string' ? body.targetLanguage : 'en';
    let translated = await translateText(text, target);
    if (translated === text && hasGemini()) {
      const [viaGemini] = await translateTextArray([text], target.split('-')[0]);
      translated = viaGemini || text;
    }
    return { status: 'success', data: { text: translated, targetLanguage: target } };
  },

  'POST /voice/speech-to-text': async (body) => speechToText(body),
  'POST /voice/text-to-speech': async (body) => textToSpeech(body),
};

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname.replace(/^\/api/, '').replace(/\/$/, '') || '/';
  const route = routes[`${req.method} ${path}`];

  res.setHeader('Cache-Control', 'no-store');
  if (!route) {
    res.status(404).json({ status: 'error', message: `Route ${path} not found` });
    return;
  }
  if (req.method !== 'GET' && rateLimited(req)) {
    res.status(429).json({ status: 'error', message: 'Too many requests, please slow down.' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const result = await route(body, Object.fromEntries(url.searchParams));
    if (result && result.audio instanceof Buffer) {
      res.setHeader('Content-Type', result.contentType || 'audio/mpeg');
      res.status(200).send(result.audio);
      return;
    }
    res.status(200).json(result);
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error(`${req.method} ${path} failed:`, err);
    res.status(status).json({ status: 'error', message: err.message || 'Server error' });
  }
}

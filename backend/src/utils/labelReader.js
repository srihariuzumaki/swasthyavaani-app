/**
 * Medicine label reader.
 *
 * 1. Cleans the photo into several versions with sharp, because strips are shiny, curved and
 *    often shot in poor light:
 *      - original:  EXIF-rotated, resized, lightly sharpened
 *      - enhanced:  greyscale, contrast-stretched, local contrast (CLAHE), sharpened
 *      - flattened: lighting divided out (cancels glare and shadow on foil), de-noised, sharpened
 * 2. Sends all versions to Gemini Vision in one request and asks for the label's fields as JSON
 *    (brand, generic, strength, maker) plus every printed line.
 * 3. Ranks candidate names with pattern and fuzzy matching (see medicineNameMatcher.js).
 *
 * The caller then looks the candidates up in order until one resolves to a real medicine.
 */
import { extractAllStructuredData, extractExpiryDate, extractBatchNumber, extractDosage } from './structuredDataExtractor.js';
import { rankCandidates, isPlaceholderName } from './medicineNameMatcher.js';

const MODEL = () => process.env.GEMINI_VISION_MODEL || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const API = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
const TIMEOUT_MS = 30000;

const stripDataUrl = (b64) => String(b64 || '').replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '');

/** Builds the cleaned-up versions of the photo. Falls back to the original alone if sharp is unavailable. */
export const prepareImageVariants = async (imageBase64) => {
  const raw = stripDataUrl(imageBase64);
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch (err) {
    console.warn('sharp unavailable, sending the photo as-is:', err.message);
    return [{ name: 'original', data: raw, mimeType: 'image/jpeg' }];
  }

  const input = Buffer.from(raw, 'base64');
  const base = () => sharp(input, { failOn: 'none' }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true });
  const meta = await sharp(input, { failOn: 'none' }).metadata().catch(() => ({}));
  // Small crops (a phone photo of just the name) gain from upscaling before sharpening.
  const small = Math.max(meta.width || 0, meta.height || 0) < 900;
  const sized = () => (small ? sharp(input, { failOn: 'none' }).rotate().resize(1400, 1400, { fit: 'inside', kernel: 'lanczos3' }) : base());

  const jobs = [
    ['original', () => sized().sharpen({ sigma: 0.8 }).jpeg({ quality: 88 })],
    ['enhanced', () => sized().grayscale().normalise({ lower: 1, upper: 99 }).clahe({ width: 48, height: 48, maxSlope: 3 }).sharpen({ sigma: 1.4, m1: 1, m2: 3 }).jpeg({ quality: 90 })],
  ];

  const variants = [];
  for (const [name, build] of jobs) {
    try {
      const buf = await build().toBuffer();
      variants.push({ name, data: buf.toString('base64'), mimeType: 'image/jpeg' });
    } catch (err) {
      console.warn(`Image variant "${name}" failed:`, err.message);
    }
  }
  // flattened: divide by a heavily blurred copy to cancel glare and shadow, then de-noise and sharpen.
  try {
    const grey = await sized().grayscale().median(3).raw().toBuffer({ resolveWithObject: true });
    const { width, height } = grey.info;
    const light = await sharp(grey.data, { raw: { width, height, channels: 1 } }).blur(Math.max(12, Math.round(Math.max(width, height) / 40))).raw().toBuffer();
    const flat = Buffer.alloc(grey.data.length);
    for (let i = 0; i < flat.length; i++) flat[i] = Math.min(255, Math.round((grey.data[i] / Math.max(1, light[i])) * 235));
    const buf = await sharp(flat, { raw: { width, height, channels: 1 } }).normalise({ lower: 2, upper: 99 }).sharpen({ sigma: 1.2 }).jpeg({ quality: 90 }).toBuffer();
    variants.push({ name: 'flattened', data: buf.toString('base64'), mimeType: 'image/jpeg' });
  } catch (err) {
    console.warn('Image variant "flattened" failed:', err.message);
  }
  return variants.length ? variants : [{ name: 'original', data: raw, mimeType: 'image/jpeg' }];
};

const PROMPT = `These images are the SAME medicine package (strip, box, bottle or prescription), photographed once and then cleaned up in different ways (colour, high-contrast, lighting-flattened). Use whichever version is most legible for each part of the text.

Read the package and return JSON with exactly these keys:
{
  "brandName": "the product's brand as printed, e.g. \\"DOLO 650\\", \\"Crocin Advance\\", \\"Augmentin 625 Duo\\". Usually the largest word(s). Not the company name. Empty string if you truly cannot read one.",
  "genericName": "the active ingredient(s) / composition, e.g. \\"Paracetamol\\", \\"Amoxycillin + Clavulanic acid\\". Empty string if not printed.",
  "strength": "e.g. \\"650 mg\\"",
  "dosageForm": "tablet, capsule, syrup, injection, cream, drops, or other",
  "manufacturer": "the company that makes or markets it, e.g. \\"Micro Labs Limited\\". Not a licence number.",
  "expiryDate": "as printed, or empty",
  "batchNumber": "as printed, or empty",
  "lines": ["every line of printed text you can read, top to bottom"],
  "confidence": 0.0
}

Rules:
- Never put a field label, placeholder or boilerplate (\\"Name\\", \\"Brand Name\\", \\"N/A\\", \\"Tablets IP\\", \\"Mfg. Lic. No.\\") in brandName or genericName.
- If the brand is partly hidden, give the part you can read; if only the generic is readable, leave brandName empty and fill genericName.
- confidence is how sure you are of brandName (0 to 1).`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    brandName: { type: 'STRING' },
    genericName: { type: 'STRING' },
    strength: { type: 'STRING' },
    dosageForm: { type: 'STRING' },
    manufacturer: { type: 'STRING' },
    expiryDate: { type: 'STRING' },
    batchNumber: { type: 'STRING' },
    lines: { type: 'ARRAY', items: { type: 'STRING' } },
    confidence: { type: 'NUMBER' },
  },
  required: ['brandName', 'genericName', 'lines'],
};

const replyText = (json) =>
  (json?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');

async function callGeminiVision(variants) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Gemini API key not configured');
  const body = {
    contents: [{
      parts: [
        { text: PROMPT },
        ...variants.map((v) => ({ inlineData: { mimeType: v.mimeType, data: v.data } })),
      ],
    }],
    generationConfig: { temperature: 0.1, responseMimeType: 'application/json', responseSchema: SCHEMA },
  };

  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1200));
    try {
      const res = await fetch(`${API(MODEL())}?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        lastErr = new Error(`Gemini Vision ${res.status}: ${detail}`);
        if ([429, 500, 503].includes(res.status)) continue;
        throw lastErr;
      }
      const text = replyText(await res.json());
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('Gemini Vision returned no JSON');
      return JSON.parse(match[0]);
    } catch (err) {
      lastErr = err;
      if (err.name !== 'TimeoutError' && !/503|429|500/.test(err.message)) break;
    }
  }
  throw lastErr;
}

const blank = (v) => (typeof v === 'string' && !isPlaceholderName(v) ? v.trim() : '');

/**
 * Reads a medicine label photo.
 * @returns {Promise<{candidates: {name, source, score}[], fields: object, text: string, variants: string[]}>}
 */
export const readMedicineLabel = async (imageBase64) => {
  const variants = await prepareImageVariants(imageBase64);
  const ai = await callGeminiVision(variants);

  const lines = Array.isArray(ai.lines) ? ai.lines.map((l) => String(l)).filter(Boolean) : [];
  const text = lines.join('\n');
  const pattern = extractAllStructuredData(text) || {};

  const fields = {
    brandName: blank(ai.brandName),
    genericName: blank(ai.genericName),
    strength: ai.strength || extractDosage(text) || '',
    dosageForm: ai.dosageForm || '',
    manufacturer: blank(String(ai.manufacturer || '').replace(/^(mfd\.?|mfg\.?|manufactured|marketed|distributed)\s*(by)?\s*[:.-]?\s*/i, '')) || null,
    expiryDate: ai.expiryDate || extractExpiryDate(text) || null,
    batchNumber: ai.batchNumber || extractBatchNumber(text) || null,
    confidence: typeof ai.confidence === 'number' ? ai.confidence : 0.6,
  };

  const candidates = rankCandidates(fields, text, [pattern.medicineName, ...(pattern.alternativeNames || [])].filter(Boolean));
  console.log('Label read:', { brand: fields.brandName, generic: fields.genericName, variants: variants.map((v) => v.name), candidates: candidates.slice(0, 5) });

  return { candidates, fields, text, variants: variants.map((v) => v.name) };
};

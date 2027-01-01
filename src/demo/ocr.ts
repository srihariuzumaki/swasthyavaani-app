/**
 * Medicine label reading in the browser, used by the web build when the
 * server can't run Gemini Vision (no GEMINI_API_KEY, or offline).
 *
 * Tesseract reads the text, then the backend's own structured-data extractor
 * picks out the medicine name, dosage, expiry, batch and manufacturer.
 */
import { extractAllStructuredData } from "../../backend/src/utils/structuredDataExtractor.js";
import { lookupMedicineRecord, BRAND_TO_GENERIC } from "./backend";
import { db } from "./store";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Brand and generic names we already know, found anywhere in the label text (brands first). */
function knownNamesIn(text: string): string[] {
  const names = [...Object.keys(BRAND_TO_GENERIC), ...db().medicines.map((m) => m.name)];
  const found: string[] = [];
  for (const name of names) {
    const match = text.match(new RegExp(`\\b${escape(name)}\\b(\\s*\\d{2,4}(?!\\s*\\/))?`, "i"));
    if (match) found.push(match[0].trim().toUpperCase());
  }
  return found;
}

export async function scanLabelInBrowser(imageBase64: string, language: string) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  let text = "";
  let confidence = 0;
  try {
    const { data } = await worker.recognize(`data:image/jpeg;base64,${imageBase64}`);
    text = data.text || "";
    confidence = (data.confidence || 0) / 100;
  } finally {
    await worker.terminate();
  }

  const info = extractAllStructuredData(text);
  const candidates = [...new Set([...knownNamesIn(text), info?.medicineName, ...(info?.alternativeNames || [])].filter(Boolean))] as string[];
  if (!candidates.length) {
    throw new Error("Could not identify medicine from image. Please enter the medicine name manually or provide a clearer image.");
  }

  for (const name of candidates.slice(0, 4)) {
    try {
      const found = await lookupMedicineRecord(name, language);
      return {
        status: "success",
        data: {
          ...found,
          source: "browser_ocr",
          confidence,
          extractedName: name,
          structuredData: {
            scanType: "label",
            dosage: info?.dosage,
            expiryDate: info?.expiryDate,
            batchNumber: info?.batchNumber,
            manufacturer: info?.manufacturer,
            ocrEngine: "tesseract-browser",
            ocrConfidence: confidence,
            aiValidated: false,
          },
        },
      };
    } catch {
      // try the next candidate
    }
  }
  throw new Error(`Could not find medicine information for "${candidates[0]}". Please try entering the medicine name manually.`);
}

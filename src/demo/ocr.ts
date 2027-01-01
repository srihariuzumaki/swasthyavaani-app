/**
 * Medicine label reading in the browser, used by the web build when the
 * server can't run Gemini Vision (no GEMINI_API_KEY, or offline).
 *
 * Tesseract reads the text, then the backend's own structured-data extractor
 * picks out the medicine name, dosage, expiry, batch and manufacturer.
 */
import { extractAllStructuredData } from "../../backend/src/utils/structuredDataExtractor.js";
import { rankCandidates } from "../../backend/src/utils/medicineNameMatcher.js";
import { lookupMedicineRecord } from "./backend";

/**
 * Cleans a photo for Tesseract on a canvas: greyscale, contrast stretch (1st–99th percentile),
 * then a 3x3 unsharp mask. Tesseract reads dark-on-light text far better this way.
 */
async function enhanceForOcr(imageBase64: string): Promise<string> {
  const img = new Image();
  img.src = `data:image/jpeg;base64,${imageBase64}`;
  await img.decode();
  const scale = Math.min(2, 1600 / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h);
  const px = frame.data;

  const grey = new Uint8ClampedArray(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0; i < grey.length; i++) {
    const g = Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
    grey[i] = g;
    hist[g]++;
  }
  const cut = (p: number) => {
    let sum = 0;
    for (let v = 0; v < 256; v++) if ((sum += hist[v]) >= grey.length * p) return v;
    return 255;
  };
  const lo = cut(0.01);
  const hi = Math.max(lo + 1, cut(0.99));
  for (let i = 0; i < grey.length; i++) grey[i] = ((grey[i] - lo) * 255) / (hi - lo);

  // Unsharp mask: out = 2*pixel - mean of its 3x3 neighbourhood.
  const out = new Uint8ClampedArray(grey.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = Math.min(h - 1, Math.max(0, y + dy));
        for (let dx = -1; dx <= 1; dx++) sum += grey[yy * w + Math.min(w - 1, Math.max(0, x + dx))];
      }
      out[y * w + x] = 2 * grey[y * w + x] - sum / 9;
    }
  }
  for (let i = 0; i < out.length; i++) {
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = out[i];
  }
  ctx.putImageData(frame, 0, 0);
  return canvas.toDataURL("image/png");
}

export async function scanLabelInBrowser(imageBase64: string, language: string) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  let text = "";
  let confidence = 0;
  try {
    // Read the cleaned-up image first; add the original's text too, since each catches different lines.
    const sources = [await enhanceForOcr(imageBase64).catch(() => null), `data:image/jpeg;base64,${imageBase64}`].filter(Boolean) as string[];
    for (const src of sources) {
      const { data } = await worker.recognize(src);
      text += `${data.text || ""}\n`;
      confidence = Math.max(confidence, (data.confidence || 0) / 100);
      if (rankCandidates({}, text).some((c) => c.source.startsWith("brand"))) break;
    }
  } finally {
    await worker.terminate();
  }

  const info = extractAllStructuredData(text);
  const candidates = rankCandidates({}, text, [info?.medicineName, ...(info?.alternativeNames || [])].filter(Boolean)).map((c) => c.name);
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

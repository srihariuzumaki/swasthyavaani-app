import { GoogleGenerativeAI } from '@google/generative-ai';

// Access environment variables at runtime for Vercel serverless
const getGeminiApiKey = () => process.env.GEMINI_API_KEY;
const isAiValidationEnabled = () => process.env.ENABLE_AI_VALIDATION === 'true';

let genAI = null;
let model = null;

/**
 * Initialize Gemini AI
 */
const initializeGemini = () => {
    const GEMINI_API_KEY = getGeminiApiKey();

    if (!GEMINI_API_KEY) {
        console.warn('Gemini API key not found. AI validation will be disabled.');
        return false;
    }

    try {
        genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
        model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' }, { timeout: 20000 });
        console.log('Gemini AI initialized successfully');
        return true;
    } catch (error) {
        console.error('Failed to initialize Gemini AI:', error);
        return false;
    }
};

/**
 * Extract text from image using Gemini Vision (FREE!)
 * @param {string} imageBase64 - Base64 encoded image
 * @param {string} scanType - Type of scan (label, handwritten, printed)
 * @returns {Promise<{text: string, confidence: number, blocks: Array}>}
 */
export const extractTextFromImageWithGemini = async (imageBase64, scanType = 'label') => {
    try {
        const GEMINI_API_KEY = getGeminiApiKey();

        if (!GEMINI_API_KEY) {
            throw new Error('Gemini API key not available');
        }

        if (!genAI) {
            genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
        }

        // All current Gemini models accept images; use the fast stable model (overridable).
        const model = genAI.getGenerativeModel({ model: process.env.GEMINI_VISION_MODEL || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' }, { timeout: 25000 });

        // Clean base64 string
        const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');

        const prompt = `You are an expert OCR system specialized in reading medicine labels and prescriptions.

Extract ALL text from this medicine label image. Focus on identifying:

**MEDICINE NAME (Brand Name):**
- Usually the LARGEST text on the label
- Often at the top or center
- Examples: GLIMESTAR M1, DOLO 650, AUGMENTIN, CROCIN
- NOT the manufacturer name (like "Mankind Pharma", "Cipla", "Sun Pharma")

**GENERIC NAME (Composition):**
- Scientific/chemical name
- Usually smaller text below brand name
- Examples: "Metformin Hydrochloride", "Paracetamol", "Amoxicillin"

**MANUFACTURER:**
- Company name (like "MANKIND PHARMA LTD", "Cipla Ltd")
- Usually at bottom or in small print
- Often includes "Ltd", "Pharma", "Laboratories"

**OTHER DETAILS:**
- Dosage: mg, ml, tablets
- Expiry date (EXP, Expiry)
- Manufacturing date (MFG, Mfd)
- Batch number (Batch, Lot, B.No)

Return the extracted text EXACTLY as it appears, maintaining layout and line breaks.
Be very accurate with medicine names vs manufacturer names.`;

        const imagePart = {
            inlineData: {
                data: cleanBase64,
                mimeType: 'image/jpeg',
            },
        };

        const result = await model.generateContent([prompt, imagePart]);
        const response = await result.response;
        const text = response.text();

        if (!text || text.trim().length === 0) {
            return {
                text: '',
                confidence: 0,
                blocks: [],
            };
        }

        console.log(`Gemini Vision extracted ${text.length} characters from ${scanType}`);

        return {
            text: text.trim(),
            confidence: 0.85, // Gemini is quite accurate
            blocks: [],
            engine: 'gemini-vision',
        };
    } catch (error) {
        console.error('Gemini Vision OCR error:', error);
        throw new Error(`Gemini Vision failed: ${error.message}`);
    }
};

/**
 * Validate and enhance OCR-extracted text using Gemini AI
 * @param {string} rawText - Raw text from OCR
 * @param {string} scanType - Type of scan (label, handwritten, printed)
 * @param {string} language - Target language for validation
 * @returns {Promise<{validated: boolean, correctedText: string, confidence: number, suggestions: Array}>}
 */
export const validateOcrText = async (rawText, scanType = 'label', language = 'en') => {
    if (!ENABLE_AI_VALIDATION || !rawText || rawText.trim().length === 0) {
        return {
            validated: false,
            correctedText: rawText,
            confidence: 0.5,
            suggestions: [],
        };
    }

    try {
        if (!model) {
            const initialized = initializeGemini();
            if (!initialized) {
                return {
                    validated: false,
                    correctedText: rawText,
                    confidence: 0.5,
                    suggestions: [],
                };
            }
        }

        const prompt = `You are an expert in pharmaceutical text recognition and validation. 
Analyze the following OCR-extracted text from a ${scanType} and:
1. Correct any OCR errors or misread characters
2. Identify medicine names, dosages, and important information
3. Provide confidence score (0-1) for the corrected text
4. Suggest improvements if needed

OCR Text:
${rawText}

Respond in JSON format:
{
  "correctedText": "corrected version of the text",
  "confidence": 0.95,
  "medicineName": "identified medicine name if any",
  "dosage": "identified dosage if any",
  "suggestions": ["suggestion 1", "suggestion 2"]
}`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Parse JSON response
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            console.warn('Gemini AI response not in expected format');
            return {
                validated: false,
                correctedText: rawText,
                confidence: 0.5,
                suggestions: [],
            };
        }

        const parsed = JSON.parse(jsonMatch[0]);

        return {
            validated: true,
            correctedText: parsed.correctedText || rawText,
            confidence: parsed.confidence || 0.7,
            medicineName: parsed.medicineName,
            dosage: parsed.dosage,
            suggestions: parsed.suggestions || [],
        };
    } catch (error) {
        console.error('Gemini AI validation error:', error);
        return {
            validated: false,
            correctedText: rawText,
            confidence: 0.5,
            suggestions: [],
        };
    }
};

/**
 * Extract structured medicine information using Gemini AI
 * @param {string} text - Text to analyze
 * @param {string} language - Target language
 * @returns {Promise<{medicineName: string, genericName: string, dosage: object, expiryDate: string, batchNumber: string, manufacturer: string}>}
 */
export const extractStructuredData = async (text, language = 'en') => {
    if (!ENABLE_AI_VALIDATION || !text || text.trim().length === 0) {
        return null;
    }

    try {
        if (!model) {
            const initialized = initializeGemini();
            if (!initialized) {
                return null;
            }
        }

        const prompt = `You are an expert in pharmaceutical information extraction.
Extract structured information from the following medicine label/prescription text:

Text:
${text}

Extract and return in JSON format:
{
  "medicineName": "brand name of medicine",
  "genericName": "generic/chemical name",
  "dosage": {
    "amount": "dosage amount",
    "unit": "mg/ml/etc",
    "form": "tablet/capsule/syrup"
  },
  "expiryDate": "expiry date in YYYY-MM-DD format if found",
  "batchNumber": "batch/lot number if found",
  "manufacturer": "manufacturer name if found",
  "confidence": 0.95
}

Return only the JSON object, no additional text.`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const responseText = response.text();

        // Parse JSON response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            console.warn('Gemini AI structured data response not in expected format');
            return null;
        }

        const parsed = JSON.parse(jsonMatch[0]);
        console.log('Gemini AI extracted structured data:', parsed);

        return parsed;
    } catch (error) {
        console.error('Gemini AI structured data extraction error:', error);
        return null;
    }
};

/**
 * Auto-detect scan type using Gemini AI
 * @param {string} text - Extracted text
 * @param {object} features - Document features from Vision API
 * @returns {Promise<{scanType: string, confidence: number}>}
 */
export const detectScanType = async (text, features = {}) => {
    if (!ENABLE_AI_VALIDATION || !text) {
        return {
            scanType: 'label',
            confidence: 0.5,
        };
    }

    try {
        if (!model) {
            const initialized = initializeGemini();
            if (!initialized) {
                return {
                    scanType: features.layout || 'label',
                    confidence: 0.5,
                };
            }
        }

        const prompt = `Analyze the following text and determine if it's from:
1. A medicine label/packaging (usually has brand name, dosage, manufacturer)
2. A handwritten prescription (doctor's handwriting, patient name, Rx)
3. A printed prescription (typed/computer-generated prescription)

Text:
${text}

Additional features:
- Has handwriting indicators: ${features.hasHandwriting || false}
- Text density: ${features.textDensity || 0}

Respond in JSON format:
{
  "scanType": "label" | "handwritten" | "printed",
  "confidence": 0.95,
  "reasoning": "brief explanation"
}`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const responseText = response.text();

        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            return {
                scanType: 'label',
                confidence: 0.5,
            };
        }

        const parsed = JSON.parse(jsonMatch[0]);

        return {
            scanType: parsed.scanType || 'label',
            confidence: parsed.confidence || 0.7,
            reasoning: parsed.reasoning,
        };
    } catch (error) {
        console.error('Gemini AI scan type detection error:', error);
        return {
            scanType: 'label',
            confidence: 0.5,
        };
    }
};

/**
 * Check if Gemini AI is available
 * @returns {boolean}
 */
export const isGeminiAvailable = () => {
    const GEMINI_API_KEY = getGeminiApiKey();
    const ENABLE_AI_VALIDATION = isAiValidationEnabled();
    return !!GEMINI_API_KEY; // Always return true if API key exists, regardless of validation flag
};

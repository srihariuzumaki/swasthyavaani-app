/**
 * Sarvam speech-to-text / text-to-speech, adapted from backend/src/routes/voice.js
 * without Express or the auth middleware (which pulls in MongoDB models).
 *
 * Difference from the backend: when Sarvam is unavailable, speech-to-text
 * returns `fallback: true` with no text instead of a canned "paracetamol", and
 * the browser uses its own speech recognition transcript.
 */
import FormData from 'form-data';

const LANGUAGE_CODE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  bn: 'bn-IN',
  mr: 'mr-IN',
  gu: 'gu-IN',
  kn: 'kn-IN',
};

// Sarvam's recommended bulbul:v3 voices per language (docs.sarvam.ai, Bulbul v3 best practices).
const DEFAULT_TTS_SPEAKERS = {
  'en-IN': 'ishita',
  'hi-IN': 'priya',
  'bn-IN': 'roopa',
  'ta-IN': 'ishita',
  'te-IN': 'neha',
  'kn-IN': 'neha',
  'ml-IN': 'pooja',
  'mr-IN': 'priya',
  'gu-IN': 'priya',
  'pa-IN': 'roopa',
  'od-IN': 'ritu',
};

// bulbul:v3 speaker names; anything else falls back to the language default.
const SPEAKERS = new Set(['shubh', 'aditya', 'ritu', 'priya', 'neha', 'rahul', 'pooja', 'rohan', 'simran', 'kavya', 'amit', 'dev', 'ishita', 'shreya', 'ratan', 'manan', 'sumit', 'roopa', 'kabir', 'aayan', 'ashutosh', 'advait', 'anand', 'tanya', 'tarun', 'sunny', 'mani', 'gokul', 'vijay', 'shruti', 'suhani', 'mohit', 'kavitha', 'rehan', 'soham', 'rupali']);

export async function speechToText({ audio, language = 'en-IN', format } = {}) {
  if (typeof audio !== 'string' || !audio) {
    return { status: 'error', message: 'Audio data is required' };
  }
  if (audio.length > 4_000_000) {
    return { status: 'error', message: 'Recording is too long' };
  }

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return { status: 'success', text: '', language, fallback: true, note: 'Sarvam not configured - use browser recognition fallback.' };
  }

  try {
    const normalizedLanguage = LANGUAGE_CODE_MAP[language] || language || 'en-IN';
    const inputFormat = String(format || 'aac').toLowerCase().split(';')[0];
    const contentType = inputFormat.includes('/') ? inputFormat : `audio/${inputFormat}`;
    const fileName = `audio.${inputFormat.replace(/[^a-z0-9]/gi, '') || 'aac'}`;

    const formData = new FormData();
    // saarika:v2.5 is deprecated; saaras:v4 in transcribe mode replaces it.
    formData.append('model', 'saaras:v4');
    formData.append('mode', 'transcribe');
    formData.append('language_code', normalizedLanguage);
    formData.append('file', Buffer.from(audio, 'base64'), { filename: fileName, contentType });
    const formBuffer = formData.getBuffer();

    const response = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: {
        'api-subscription-key': apiKey,
        ...formData.getHeaders(),
        'Content-Length': String(formBuffer.length),
      },
      body: formBuffer,
    });
    if (!response.ok) {
      throw new Error(`Sarvam STT failed with status ${response.status}: ${await response.text().catch(() => '')}`);
    }
    const data = await response.json();
    return {
      status: 'success',
      text: data.transcript || data.text || '',
      language: data.language_code || normalizedLanguage,
    };
  } catch (error) {
    console.error('Sarvam STT failed, using browser fallback:', error);
    return { status: 'success', text: '', language, fallback: true, note: 'Sarvam error - use browser recognition fallback.' };
  }
}

export async function textToSpeech({ text, language = 'en-IN', speaker } = {}) {
  if (typeof text !== 'string' || !text.trim()) {
    return { status: 'error', message: 'Text is required' };
  }
  const apiKey = process.env.SARVAM_API_KEY;
  const normalizedLanguage = LANGUAGE_CODE_MAP[language] || language || 'en-IN';
  const fallback = {
    status: 'success',
    message: 'Sarvam TTS unavailable. Falling back to browser speech.',
    text,
    language: normalizedLanguage,
    note: 'Sarvam TTS not available - using browser SpeechSynthesis fallback.',
  };
  if (!apiKey) return fallback;

  try {
    const response = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { 'api-subscription-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // Cap request size to protect the API quota
        text: text.slice(0, 2500), // REST limit for bulbul:v3
        model: 'bulbul:v3', // bulbul:v2 was retired
        pace: 0.95,
        target_language_code: normalizedLanguage,
        speaker: SPEAKERS.has(speaker) ? speaker : DEFAULT_TTS_SPEAKERS[normalizedLanguage] || 'ishita',
        audio_format: 'mp3',
      }),
    });
    if (!response.ok) {
      throw new Error(`Sarvam TTS failed with status ${response.status}: ${await response.text().catch(() => '')}`);
    }
    const data = await response.json();
    const audioBase64 = data?.audios?.[0];
    if (!audioBase64) throw new Error('Sarvam TTS response missing audio data');
    return { audio: Buffer.from(audioBase64, 'base64') };
  } catch (error) {
    console.error('Sarvam TTS failed, falling back to browser:', error);
    return fallback;
  }
}

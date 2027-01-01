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

const DEFAULT_TTS_SPEAKERS = {
  'en-IN': 'anushka',
  'hi-IN': 'manisha',
  'bn-IN': 'vidya',
  'ta-IN': 'arya',
  'te-IN': 'abhilash',
  'kn-IN': 'karun',
  'ml-IN': 'hitesh',
  'mr-IN': 'manisha',
  'gu-IN': 'vidya',
  'pa-IN': 'abhilash',
  'od-IN': 'arya',
};

const SPEAKERS = new Set(['anushka', 'manisha', 'vidya', 'arya', 'abhilash', 'karun', 'hitesh']);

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
    formData.append('model', 'saarika:v2.5');
    formData.append('language_code', normalizedLanguage);
    formData.append('file', Buffer.from(audio, 'base64'), { filename: fileName, contentType });
    const formBuffer = formData.getBuffer();

    const response = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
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
      headers: { 'api-subscription-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // Cap request size to protect the API quota
        text: text.slice(0, 1500),
        model: 'bulbul:v2',
        target_language_code: normalizedLanguage,
        speaker: SPEAKERS.has(speaker) ? speaker : DEFAULT_TTS_SPEAKERS[normalizedLanguage] || 'anushka',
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

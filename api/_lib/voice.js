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


// ---------------------------------------------------------------------------
// Gemini backup: used when Sarvam is missing, out of credits, or erroring.
// ---------------------------------------------------------------------------
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const GEMINI_TTS_MODELS = (process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts,gemini-3.1-flash-tts-preview')
  .split(',').map((m) => m.trim()).filter(Boolean);
const GEMINI_STT_MODEL = process.env.GEMINI_STT_MODEL || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const LANGUAGE_NAMES = {
  'en-IN': 'Indian English', 'hi-IN': 'Hindi', 'ta-IN': 'Tamil', 'te-IN': 'Telugu',
  'bn-IN': 'Bengali', 'mr-IN': 'Marathi', 'gu-IN': 'Gujarati', 'kn-IN': 'Kannada',
};

/** Wrap raw 16-bit little-endian PCM in a WAV header so browsers can play it. */
function pcmToWav(pcm, sampleRate = 24000, channels = 1) {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function geminiTextToSpeech(text, languageCode) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const language = LANGUAGE_NAMES[languageCode] || 'the same language as the text';
  for (const model of GEMINI_TTS_MODELS) {
    try {
      const response = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${key}`, {
        method: 'POST',
        signal: AbortSignal.timeout(30000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Read the following ${language} text aloud clearly and calmly, at a gentle pace, exactly as written.\nTEXT:\n${text.slice(0, 1500)}` }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          },
        }),
      });
      if (!response.ok) {
        console.error(`Gemini TTS (${model}) failed: ${response.status} ${(await response.text().catch(() => '')).slice(0, 300)}`);
        continue;
      }
      const data = await response.json();
      const part = (data?.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data);
      if (!part) continue;
      const mime = part.inlineData.mimeType || '';
      const bytes = Buffer.from(part.inlineData.data, 'base64');
      if (/wav|mpeg|mp3|ogg/.test(mime)) return { audio: bytes, contentType: mime.split(';')[0] };
      const rate = Number((mime.match(/rate=(\d+)/) || [])[1]) || 24000;
      return { audio: pcmToWav(bytes, rate), contentType: 'audio/wav' };
    } catch (error) {
      console.error(`Gemini TTS (${model}) error:`, error);
    }
  }
  return null;
}

async function geminiSpeechToText(audio, languageCode, mimeType) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const language = LANGUAGE_NAMES[languageCode] || 'the spoken language';
  try {
    const response = await fetch(`${GEMINI_BASE}/${GEMINI_STT_MODEL}:generateContent?key=${key}`, {
      method: 'POST',
      signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: `Transcribe this short recording. The speaker is most likely using ${language}. Write the words in that language's own script. Reply with the transcript only, no quotes or notes. If nothing intelligible is said, reply with an empty string.` },
            { inlineData: { mimeType, data: audio } },
          ],
        }],
      }),
    });
    if (!response.ok) {
      console.error(`Gemini STT failed: ${response.status} ${(await response.text().catch(() => '')).slice(0, 300)}`);
      return null;
    }
    const data = await response.json();
    const text = (data?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
    return text.replace(/^["'“]+|["'”]+$/g, '');
  } catch (error) {
    console.error('Gemini STT error:', error);
    return null;
  }
}

export async function speechToText({ audio, language = 'en-IN', format } = {}) {
  if (typeof audio !== 'string' || !audio) {
    return { status: 'error', message: 'Audio data is required' };
  }
  if (audio.length > 4_000_000) {
    return { status: 'error', message: 'Recording is too long' };
  }

  const apiKey = process.env.SARVAM_API_KEY;
  const normalizedLanguage = LANGUAGE_CODE_MAP[language] || language || 'en-IN';
  const inputFormat = String(format || 'aac').toLowerCase().split(';')[0];
  const contentType = inputFormat.includes('/') ? inputFormat : `audio/${inputFormat}`;

  const viaGemini = async (reason) => {
    const text = await geminiSpeechToText(audio, normalizedLanguage, contentType);
    if (text) return { status: 'success', text, language: normalizedLanguage, engine: 'gemini' };
    return { status: 'success', text: '', language, fallback: true, note: `${reason} - use browser recognition fallback.` };
  };

  if (!apiKey) return viaGemini('Sarvam not configured');

  try {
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
    console.error('Sarvam STT failed, trying Gemini:', error);
    return viaGemini('Sarvam error');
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
    message: 'Server speech unavailable. Falling back to browser speech.',
    text,
    language: normalizedLanguage,
    note: 'Server TTS not available - using browser SpeechSynthesis fallback.',
  };
  const viaGemini = async () => (await geminiTextToSpeech(text, normalizedLanguage)) || fallback;
  if (!apiKey) return viaGemini();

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
    return { audio: Buffer.from(audioBase64, 'base64'), contentType: 'audio/mpeg' };
  } catch (error) {
    console.error('Sarvam TTS failed, trying Gemini:', error);
    return viaGemini();
  }
}

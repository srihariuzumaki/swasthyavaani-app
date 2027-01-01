// Voice service for Sarvam API integration
// Simple demo implementation for multilingual voice features with native fallbacks

import { Capacitor } from "@capacitor/core";
import { VoiceRecorder } from "capacitor-voice-recorder";
import { WEB_DEMO, WEB_API_BASE } from "@/demo/mode";
import { toast } from "sonner";

const apiBase = () =>
  WEB_DEMO ? WEB_API_BASE : import.meta.env.VITE_API_URL || 'https://swasthyavaani-app.vercel.app/api';

interface VoiceConfig {
  language: string;
  apiKey?: string;
}

// Map app language codes to Sarvam API language codes
const LANGUAGE_MAP: Record<string, string> = {
  'en': 'en-IN',
  'hi': 'hi-IN',
  'ta': 'ta-IN',
  'te': 'te-IN',
  'bn': 'bn-IN',
  'mr': 'mr-IN',
  'gu': 'gu-IN',
  'kn': 'kn-IN',
};

class VoiceService {
  private isRecording = false;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private isNativeRecording = false;
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private audioResolve: (() => void) | null = null;
  private browserSpeechResolver: (() => void) | null = null;
  // Browser speech recognition that runs alongside the recording, used when
  // the server can't transcribe (Sarvam not configured or unreachable).
  private recognition: any = null;
  private recognitionTranscript = "";
  private recognitionDone: Promise<void> | null = null;

  private startBrowserRecognition() {
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) return;
    try {
      const lang = localStorage.getItem('app_language') || 'en';
      const recognition = new Recognition();
      recognition.lang = LANGUAGE_MAP[lang] || 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = false;
      this.recognitionTranscript = "";
      recognition.onresult = (event: any) => {
        let text = "";
        for (let i = 0; i < event.results.length; i++) {
          if (event.results[i].isFinal) text += event.results[i][0].transcript;
        }
        this.recognitionTranscript = text.trim();
      };
      this.recognitionDone = new Promise((resolve) => {
        recognition.onend = () => resolve();
        recognition.onerror = () => resolve();
      });
      recognition.start();
      this.recognition = recognition;
    } catch (error) {
      console.warn('Browser speech recognition unavailable:', error);
      this.recognition = null;
    }
  }

  private async stopBrowserRecognition() {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch {
      /* already stopped */
    }
    // Final results arrive shortly after stop(); don't wait forever.
    await Promise.race([this.recognitionDone, new Promise((r) => setTimeout(r, 2000))]);
    this.recognition = null;
  }

  // Convert audio blob to base64
  private async audioToBase64(audioBlob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(audioBlob);
    });
  }

  private stopCurrentAudio(resolvePromise = false) {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }

    if (this.currentAudioUrl) {
      URL.revokeObjectURL(this.currentAudioUrl);
      this.currentAudioUrl = null;
    }

    if (resolvePromise && this.audioResolve) {
      this.audioResolve();
    }

    this.audioResolve = null;
  }

  private base64ToBlob(base64: string, contentType: string): Blob {
    const byteCharacters = atob(base64);
    const byteArrays = [];

    for (let offset = 0; offset < byteCharacters.length; offset += 512) {
      const slice = byteCharacters.slice(offset, offset + 512);
      const byteNumbers = new Array(slice.length);
      for (let i = 0; i < slice.length; i++) {
        byteNumbers[i] = slice.charCodeAt(i);
      }
      byteArrays.push(new Uint8Array(byteNumbers));
    }

    return new Blob(byteArrays, { type: contentType });
  }

  private async ensureNativePermission(): Promise<void> {
    const hasPermission = await VoiceRecorder.hasAudioRecordingPermission();
    if (!hasPermission.value) {
      const request = await VoiceRecorder.requestAudioRecordingPermission();
      if (!request.value) {
        throw new Error('Microphone permission denied');
      }
    }
  }

  // Start recording audio
  async startRecording(): Promise<void> {
    try {
      if (Capacitor.isNativePlatform()) {
        const canRecord = await VoiceRecorder.canDeviceVoiceRecord();
        if (!canRecord.value) {
          throw new Error('Device cannot record audio');
        }

        await this.ensureNativePermission();
        await VoiceRecorder.startRecording();
        this.isRecording = true;
        this.isNativeRecording = true;
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // First format the browser can record. Ogg (Firefox) suits the Gemini
      // transcription backup; Chrome records WebM; Safari/iOS needs MP4.
      const mimeType = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((type) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type));
      this.mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      this.audioChunks = [];

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.start();
      this.isRecording = true;
      if (WEB_DEMO) this.startBrowserRecognition();
    } catch (error) {
      console.error('Error starting recording:', error);
      throw new Error('Could not access microphone');
    }
  }

  // Stop recording and return audio blob
  async stopRecording(): Promise<Blob> {
    if (Capacitor.isNativePlatform()) {
      if (!this.isNativeRecording) {
        throw new Error('Not recording');
      }

      const result = await VoiceRecorder.stopRecording();
      this.isRecording = false;
      this.isNativeRecording = false;

      const recordData = result.value.recordDataBase64;
      if (!recordData) {
        throw new Error('No audio data captured');
      }

      const mimeType = result.value.mimeType || 'audio/aac';
      return this.base64ToBlob(recordData, mimeType);
    }

    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || !this.isRecording) {
        reject(new Error('Not recording'));
        return;
      }

      this.mediaRecorder.onstop = async () => {
        await this.stopBrowserRecognition();
        const audioBlob = new Blob(this.audioChunks, { type: this.mediaRecorder?.mimeType || 'audio/webm' });
        this.audioChunks = [];
        this.isRecording = false;
        
        // Stop all tracks
        if (this.mediaRecorder?.stream) {
          this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
        }
        
        resolve(audioBlob);
      };

      this.mediaRecorder.stop();
    });
  }

  // Convert speech to text using Sarvam API (via backend)
  async speechToText(audioBlob: Blob, language: string): Promise<string> {
    try {
      const base64Audio = await this.audioToBase64(audioBlob);
      const sarvamLang = LANGUAGE_MAP[language] || LANGUAGE_MAP['en'];
      const mimeType = audioBlob.type || 'audio/aac';
      const format = mimeType.split('/')[1] || 'aac';

      const response = await fetch(`${apiBase()}/voice/speech-to-text`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          audio: base64Audio,
          language: sarvamLang,
          format,
        }),
      });

      if (!response.ok) {
        if (WEB_DEMO && this.recognitionTranscript) return this.recognitionTranscript;
        throw new Error('Failed to convert speech to text');
      }

      const data = await response.json();
      if (WEB_DEMO && (data.fallback || !data.text)) return this.recognitionTranscript;
      return data.text || '';
    } catch (error) {
      console.error('Error in speech to text:', error);
      if (WEB_DEMO && this.recognitionTranscript) return this.recognitionTranscript;
      throw error;
    }
  }

  // Convert text to speech using Sarvam API (via backend) or browser TTS as fallback
  async textToSpeech(text: string, language: string, speaker?: string): Promise<void> {
    try {
      const sarvamLang = LANGUAGE_MAP[language] || LANGUAGE_MAP['en'];
      const payload: Record<string, string> = {
        text,
        language: sarvamLang,
      };

      if (speaker) {
        payload.speaker = speaker;
      }

      const response = await fetch(`${apiBase()}/voice/text-to-speech`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const contentType = response.headers.get('content-type');
      
      if (!response.ok) {
        // Fallback to browser TTS
        this.speakWithBrowserTTS(text, language);
        return;
      }

      // If we get audio blob, play it
      if (contentType && contentType.includes('audio')) {
        const audioBlob = await response.blob();
        await this.playAudio(audioBlob);
        return;
      } else if (contentType && contentType.includes('application/json')) {
        const data = await response.json().catch(() => null);
        if (data?.note?.includes('fallback') || data?.message?.includes('fallback')) {
          await this.speakWithBrowserTTS(text, language);
          return;
        }
      }

      await this.speakWithBrowserTTS(text, language);
    } catch (error) {
      console.error('Error in text to speech:', error);
      // Fallback to browser TTS
      await this.speakWithBrowserTTS(text, language);
    }
  }

  // Browser TTS fallback
  private speakWithBrowserTTS(text: string, language: string): Promise<void> {
    return new Promise((resolve) => {
      if ('speechSynthesis' in window) {
        this.stopCurrentAudio();
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        
        // Map language codes to browser TTS codes
        const browserLangMap: Record<string, string> = {
          'en': 'en-IN',
          'hi': 'hi-IN',
          'ta': 'ta-IN',
          'te': 'te-IN',
          'bn': 'bn-IN',
          'mr': 'mr-IN',
          'gu': 'gu-IN',
          'kn': 'kn-IN',
        };
        
        utterance.lang = browserLangMap[language] || 'en-IN';
        // Pick an installed voice for this language; browsers otherwise read
        // Indic text with an English voice or stay silent.
        const voices = window.speechSynthesis.getVoices();
        const base = utterance.lang.split('-')[0];
        const voice =
          voices.find((v) => v.lang?.toLowerCase() === utterance.lang.toLowerCase()) ||
          voices.find((v) => v.lang?.toLowerCase().startsWith(base));
        if (voice) {
          utterance.voice = voice;
        } else if (voices.length > 0 && base !== 'en') {
          toast.error('Read-aloud is unavailable right now, and this browser has no voice installed for this language.');
          resolve();
          return;
        }
        utterance.rate = 0.9;
        utterance.pitch = 1;

        this.browserSpeechResolver = resolve;

        utterance.onend = () => {
          this.browserSpeechResolver?.();
          this.browserSpeechResolver = null;
        };

        utterance.onerror = () => {
          this.browserSpeechResolver?.();
          this.browserSpeechResolver = null;
        };
        
        window.speechSynthesis.speak(utterance);
      } else {
        resolve();
      }
    });
  }

  // Stop speaking
  stopSpeaking(): void {
    this.stopCurrentAudio(true);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.browserSpeechResolver) {
      this.browserSpeechResolver();
      this.browserSpeechResolver = null;
    }
  }

  // Play audio blob
  private playAudio(audioBlob: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
      this.stopCurrentAudio();
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      this.currentAudio = audio;
      this.currentAudioUrl = audioUrl;
      this.audioResolve = resolve;

      audio.onended = () => {
        this.stopCurrentAudio();
        resolve();
      };

      audio.onerror = (event) => {
        console.error('Audio playback error:', event);
        this.stopCurrentAudio();
        reject(new Error('Audio playback failed'));
      };

      audio.play().catch((error) => {
        console.error('Failed to start audio playback:', error);
        this.stopCurrentAudio();
        reject(error);
      });
    });
  }

  // Check if currently recording
  getRecordingState(): boolean {
    return this.isRecording;
  }
}

export const voiceService = new VoiceService();
export default voiceService;


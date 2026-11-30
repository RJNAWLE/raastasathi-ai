import { LanguageCode } from "../types/api";
import { requestServerTTS } from "./api";

export interface AvailableTTSVoice {
  name: string;
  lang: string;
  voiceURI: string;
}

export function listSpeechVoices(): AvailableTTSVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices().map((v) => ({
    name: v.name,
    lang: v.lang,
    voiceURI: v.voiceURI,
  }));
}

export function pickBestVoice(
  language: LanguageCode,
  preferredUri?: string
): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (preferredUri) {
    const chosen = voices.find((v) => v.voiceURI === preferredUri);
    if (chosen) return chosen;
  }

  const exact = voices.find((v) => v.lang.toLowerCase() === language.toLowerCase());
  if (exact) return exact;

  const prefix = language.split("-")[0].toLowerCase();
  const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (prefixMatch) return prefixMatch;

  // Fallback for Marathi -> Hindi voice only if an authentic Hindi voice exists
  if (language === "mr-IN") {
    const hiFallback = voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
    if (hiFallback) return hiFallback;
  }

  return null;
}

let activeAudio: HTMLAudioElement | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let playbackToken = 0;

function clearAudioElement(): void {
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
}

export function stopSpeaking(): void {
  playbackToken += 1;
  clearAudioElement();
  if (activeUtterance) {
    activeUtterance.onstart = null;
    activeUtterance.onend = null;
    activeUtterance.onerror = null;
    activeUtterance = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors in restricted environments
    }
  }
}

export function pauseSpeaking(): void {
  if (activeAudio && !activeAudio.paused) {
    activeAudio.pause();
    return;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
      }
    } catch {
      // Ignore unsupported pause
    }
  }
}

export function resumeSpeaking(): void {
  if (activeAudio && activeAudio.paused) {
    void activeAudio.play().catch(() => {});
    return;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // Ignore unsupported resume
    }
  }
}

async function tryServerAudioPlayback(
  text: string,
  options: {
    language: LanguageCode;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  },
  token: number
): Promise<boolean> {
  try {
    const res = await requestServerTTS({
      text,
      language: options.language,
      include_audio_base64: true,
    });
    if (token !== playbackToken) return true;
    if (res.audio_base64 && res.mime_type) {
      const audio = new Audio(`data:${res.mime_type};base64,${res.audio_base64}`);
      activeAudio = audio;
      audio.playbackRate = options.rate ?? 0.95;
      audio.onended = () => {
        if (token === playbackToken) {
          activeAudio = null;
          options.onEnd?.();
        }
      };
      audio.onerror = () => {
        if (token === playbackToken) {
          activeAudio = null;
          options.onError?.();
        }
      };
      await audio.play();
      if (token === playbackToken) {
        options.onStart?.();
      }
      return true;
    }
  } catch {
    // Fall through to browser speechSynthesis fallback
  }
  return false;
}

function speakWithBrowserSynthesis(
  text: string,
  voice: SpeechSynthesisVoice | null,
  options: {
    language: LanguageCode;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  },
  token: number,
  allowServerFallback: boolean
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options.onError?.();
    return;
  }

  // Delay slightly after cancel() to avoid Chromium/WebKit cancelling the new utterance synchronously
  window.setTimeout(() => {
    if (token !== playbackToken) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = options.language;
    utterance.rate = options.rate ?? 0.95;
    if (voice) {
      utterance.voice = voice;
    }

    let started = false;
    activeUtterance = utterance;

    const watchdog = window.setTimeout(() => {
      if (!started && token === playbackToken && allowServerFallback) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        activeUtterance = null;
        void tryServerAudioPlayback(text, options, token).then((ok) => {
          if (!ok && token === playbackToken) {
            options.onError?.();
          }
        });
      }
    }, 900);

    utterance.onstart = () => {
      started = true;
      window.clearTimeout(watchdog);
      if (token === playbackToken) {
        options.onStart?.();
      }
    };

    utterance.onend = () => {
      window.clearTimeout(watchdog);
      if (token === playbackToken) {
        activeUtterance = null;
        options.onEnd?.();
      }
    };

    utterance.onerror = () => {
      window.clearTimeout(watchdog);
      if (token !== playbackToken) return;
      activeUtterance = null;
      if (allowServerFallback) {
        void tryServerAudioPlayback(text, options, token).then((ok) => {
          if (!ok && token === playbackToken) {
            options.onError?.();
          }
        });
      } else {
        options.onError?.();
      }
    };

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      window.clearTimeout(watchdog);
      activeUtterance = null;
      if (allowServerFallback) {
        void tryServerAudioPlayback(text, options, token).then((ok) => {
          if (!ok && token === playbackToken) {
            options.onError?.();
          }
        });
      } else {
        options.onError?.();
      }
    }
  }, 60);
}

export async function speakText(
  text: string,
  options: {
    language: LanguageCode;
    rate?: number;
    preferredVoiceUri?: string;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): Promise<void> {
  stopSpeaking();
  const token = playbackToken;

  const hasBrowserTTS = typeof window !== "undefined" && "speechSynthesis" in window;
  const matchedVoice = hasBrowserTTS
    ? pickBestVoice(options.language, options.preferredVoiceUri)
    : null;

  // If browser has a genuine matching voice for the selected language, use it with gTTS fallback;
  // otherwise use server gTTS MP3 audio first so Hindi/Marathi/English always sound clear.
  if (hasBrowserTTS && matchedVoice) {
    speakWithBrowserSynthesis(text, matchedVoice, options, token, true);
    return;
  }

  const playedServerAudio = await tryServerAudioPlayback(text, options, token);
  if (playedServerAudio || token !== playbackToken) {
    return;
  }

  if (hasBrowserTTS) {
    speakWithBrowserSynthesis(text, null, options, token, false);
  } else {
    options.onError?.();
  }
}

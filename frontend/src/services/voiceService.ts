import { LanguageCode } from "../types/api";

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((ev: SpeechRecognitionErrEvent) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionResultEvent {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string; confidence: number };
    };
  };
}

interface SpeechRecognitionErrEvent {
  error: string;
  message?: string;
}

function getRecognitionConstructor(): (new () => BrowserSpeechRecognition) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => BrowserSpeechRecognition)
    | null;
}

export function isBrowserSpeechSupported(): boolean {
  return typeof window !== "undefined" && getRecognitionConstructor() !== null;
}

export interface SpeechSession {
  stop: () => void;
}

export function startBrowserSpeechRecognition(
  language: LanguageCode,
  callbacks: {
    onTranscript: (text: string, isFinal: boolean) => void;
    onError: (errorMessage: string) => void;
    onEnd: () => void;
  }
): SpeechSession | null {
  const Ctor = getRecognitionConstructor();
  if (!Ctor) {
    callbacks.onError("unsupported");
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = language;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event: SpeechRecognitionResultEvent) => {
    let combined = "";
    let isFinal = false;
    for (let i = 0; i < event.results.length; i += 1) {
      combined += event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        isFinal = true;
      }
    }
    callbacks.onTranscript(combined.trim(), isFinal);
  };

  recognition.onerror = (event: SpeechRecognitionErrEvent) => {
    callbacks.onError(event.error || "speech_error");
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  try {
    recognition.start();
    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignore already stopped recognition
        }
      },
    };
  } catch {
    callbacks.onError("start_failed");
    return null;
  }
}

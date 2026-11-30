import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, MicOff, RotateCcw, Trash2 } from "lucide-react";
import { LanguageCode } from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";
import { VoiceWave } from "../components/VoiceWave";
import {
  isBrowserSpeechSupported,
  SpeechSession,
  startBrowserSpeechRecognition,
} from "../services/voiceService";

interface VoiceInputScreenProps {
  language: LanguageCode;
  transcript: string;
  onTranscriptChange: (text: string) => void;
  onSubmit: (text: string) => void;
  onBack: () => void;
  autoStart?: boolean;
  isLoading: boolean;
}

export const VoiceInputScreen: React.FC<VoiceInputScreenProps> = ({
  language,
  transcript,
  onTranscriptChange,
  onSubmit,
  onBack,
  autoStart = true,
  isLoading,
}) => {
  const t = TRANSLATIONS[language];
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const sessionRef = useRef<SpeechSession | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const speechSupported = isBrowserSpeechSupported();

  const stopListening = () => {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setIsListening(false);
  };

  const startListening = () => {
    setSpeechError(null);
    if (!speechSupported) {
      setSpeechError(t.browserSpeechUnsupported);
      textareaRef.current?.focus();
      return;
    }

    stopListening();
    setIsListening(true);
    sessionRef.current = startBrowserSpeechRecognition(language, {
      onTranscript: (text) => {
        onTranscriptChange(text);
      },
      onError: (err) => {
        setIsListening(false);
        if (err === "not-allowed" || err === "service-not-allowed") {
          setSpeechError(
            language === "mr-IN"
              ? "मायक्रोफोन परवानगी नाकारली आहे. कृपया खाली टाइप करा किंवा Wispr Flow वापरा."
              : "Microphone permission denied. Please type or use Wispr Flow dictation below."
          );
        } else if (err === "no-speech") {
          setSpeechError(
            language === "mr-IN"
              ? "आवाज ऐकू आला नाही. कृपया पुन्हा प्रयत्न करा किंवा खाली टाइप करा."
              : "No speech detected. Please retry or dictate below."
          );
        } else {
          setSpeechError(t.browserSpeechUnsupported);
        }
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  useEffect(() => {
    if (autoStart && speechSupported) {
      startListening();
    } else {
      textareaRef.current?.focus();
    }
    return () => {
      sessionRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-md text-center space-y-5">
        <VoiceWave active={isListening} />

        <div>
          <h1 className="text-2xl font-extrabold text-brand-blue">
            {isListening ? t.listeningTitle : t.tapToSpeak}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.listeningSubtitle}</p>
        </div>

        {/* Big Mic Control */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isListening ? (
            <button
              type="button"
              onClick={startListening}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-brand-blue px-6 py-4 text-base font-bold text-white shadow-md hover:bg-brand-blue-light"
            >
              <Mic className="h-6 w-6" />
              <span>{t.startMic}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopListening}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-red-600 px-6 py-4 text-base font-bold text-white shadow-md hover:bg-red-700"
            >
              <MicOff className="h-6 w-6" />
              <span>{t.stopMic}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onTranscriptChange("");
              startListening();
            }}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-5 w-5" />
            <span>{t.retryMic}</span>
          </button>
        </div>

        {speechError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 text-left"
          >
            {speechError}
          </div>
        )}

        {/* Editable Transcript + Wispr Flow Dictation Target */}
        <div className="text-left space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <label htmlFor="voice-transcript-editor" className="text-sm font-bold text-slate-800">
              {t.editTranscriptLabel}
            </label>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-brand-green">
              Wispr Flow Dictation Box
            </span>
          </div>
          <textarea
            id="voice-transcript-editor"
            ref={textareaRef}
            rows={3}
            value={transcript}
            onChange={(e) => onTranscriptChange(e.target.value)}
            placeholder={t.inputPlaceholder}
            className="w-full rounded-2xl border-2 border-brand-blue/30 bg-slate-50 p-4 text-lg font-medium text-slate-900 focus:border-brand-green focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => {
                onTranscriptChange("");
                textareaRef.current?.focus();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t.clearText}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isLoading || !transcript.trim()}
            onClick={() => {
              stopListening();
              onSubmit(transcript.trim());
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-brand-green px-7 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-brand-green-bright disabled:opacity-50"
          >
            <span>{isLoading ? t.loadingText : t.submitTranscript}</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

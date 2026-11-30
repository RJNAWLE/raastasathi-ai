import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Pause, Play, RotateCcw, Square, Volume2 } from "lucide-react";
import { LanguageCode, RouteAlternativeDTO } from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";
import { LeafletMap } from "../components/LeafletMap";
import {
  pauseSpeaking,
  resumeSpeaking,
  speakText,
  stopSpeaking,
} from "../services/ttsService";

interface GuidanceScreenProps {
  language: LanguageCode;
  journey: RouteAlternativeDTO | null;
  userLocation: { lat: number; lon: number } | null;
  autoSpeak: boolean;
  speechRate: number;
  preferredVoiceUri: string;
  onBackToResults: () => void;
}

export const GuidanceScreen: React.FC<GuidanceScreenProps> = ({
  language,
  journey,
  userLocation,
  autoSpeak,
  speechRate,
  preferredVoiceUri,
  onBackToResults,
}) => {
  const t = TRANSLATIONS[language];
  const [speechState, setSpeechState] = useState<"idle" | "playing" | "paused">("idle");
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  const getStepText = (step: RouteAlternativeDTO["guidance_steps"][number]) => {
    if (language === "mr-IN") return step.instruction_mr;
    if (language === "hi-IN") return step.instruction_hi;
    return step.instruction_en;
  };

  const fullScript = useMemo(() => {
    if (!journey) return "";
    return journey.guidance_steps.map((s) => getStepText(s)).join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey, language]);

  const handlePlayAll = () => {
    if (!fullScript) return;
    setSpeechState("playing");
    void speakText(fullScript, {
      language,
      rate: speechRate,
      preferredVoiceUri,
      onStart: () => setSpeechState("playing"),
      onEnd: () => setSpeechState("idle"),
      onError: () => setSpeechState("idle"),
    });
  };

  const handleSpeakStep = (index: number) => {
    if (!journey) return;
    setActiveStepIdx(index);
    const step = journey.guidance_steps[index];
    setSpeechState("playing");
    void speakText(getStepText(step), {
      language,
      rate: speechRate,
      preferredVoiceUri,
      onStart: () => setSpeechState("playing"),
      onEnd: () => setSpeechState("idle"),
      onError: () => setSpeechState("idle"),
    });
  };

  useEffect(() => {
    stopSpeaking();
    setSpeechState("idle");
    if (journey && autoSpeak && fullScript) {
      handlePlayAll();
    }
    return () => {
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey?.journey_id, language]);

  if (!journey) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-brand-blue">
            {t.guidanceTitle}
          </h1>
          <p className="text-sm font-medium text-slate-600">
            {language === "mr-IN"
              ? journey.title_mr
              : language === "hi-IN"
                ? journey.title_hi
                : journey.title_en}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            onBackToResults();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.navResults}</span>
        </button>
      </div>

      {/* Audio Player Control Bar */}
      <div className="rounded-2xl bg-brand-blue p-4 sm:p-5 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-6 w-6 text-emerald-300" />
            <span className="font-bold text-base">
              {language === "mr-IN"
                ? "मराठी आवाज मार्गदर्शन"
                : language === "hi-IN"
                  ? "आवाज़ मार्गदर्शन"
                  : "Voice Guidance Controls"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {speechState === "idle" && (
              <button
                type="button"
                onClick={handlePlayAll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-green-bright px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
              >
                <Play className="h-4 w-4" />
                <span>{t.playAudio}</span>
              </button>
            )}
            {speechState === "playing" && (
              <button
                type="button"
                onClick={() => {
                  pauseSpeaking();
                  setSpeechState("paused");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-600"
              >
                <Pause className="h-4 w-4" />
                <span>{t.pauseAudio}</span>
              </button>
            )}
            {speechState === "paused" && (
              <button
                type="button"
                onClick={() => {
                  resumeSpeaking();
                  setSpeechState("playing");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-green-bright px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
              >
                <Play className="h-4 w-4" />
                <span>{t.resumeAudio}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePlayAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/25"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t.repeatAudio}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setSpeechState("idle");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-sm font-semibold text-blue-100 hover:bg-white/20"
            >
              <Square className="h-4 w-4" />
              <span>{t.stopAudio}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Step-by-Step Instructions */}
        <ol className="space-y-3 lg:col-span-7">
          {journey.guidance_steps.map((step, idx) => {
            const isActive = activeStepIdx === idx;
            return (
              <li
                key={step.step_number}
                onClick={() => handleSpeakStep(idx)}
                className={`cursor-pointer rounded-2xl border-2 bg-white p-4 sm:p-5 shadow-sm transition ${
                  isActive
                    ? "border-brand-green ring-2 ring-emerald-100"
                    : "border-slate-200 hover:border-brand-blue/40"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                      isActive
                        ? "bg-brand-green text-white"
                        : "bg-brand-blue text-white"
                    }`}
                  >
                    {step.step_number}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                      {getStepText(step)}
                    </p>
                    {language !== "en-IN" && (
                      <p className="text-xs text-slate-500">{step.instruction_en}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Speak step ${step.step_number}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeakStep(idx);
                    }}
                    className="rounded-xl bg-blue-50 p-2.5 text-brand-blue hover:bg-blue-100"
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <LeafletMap
              userLocation={userLocation}
              selectedAlternative={journey}
              heightClass="h-72 sm:h-96"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from "react";
import { Database, Upload, Volume2 } from "lucide-react";
import {
  DataStatusResponse,
  LanguageCode,
  UserSettings,
} from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";
import { AvailableTTSVoice, listSpeechVoices, speakText } from "../services/ttsService";
import { fetchDataStatus, fetchHealth, uploadVerifiedDataset } from "../services/api";

interface SettingsScreenProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onDataImported: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  onDataImported,
}) => {
  const t = TRANSLATIONS[settings.language];
  const [voices, setVoices] = useState<AvailableTTSVoice[]>([]);
  const [dataStatus, setDataStatus] = useState<DataStatusResponse | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  useEffect(() => {
    setVoices(listSpeechVoices());
    const handler = () => setVoices(listSpeechVoices());
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = handler;
    }
    fetchDataStatus()
      .then(setDataStatus)
      .catch(() => {});
    fetchHealth()
      .then((h) => setGeminiConfigured(h.gemini_configured))
      .catch(() => {});
  }, []);

  const handleTestVoice = () => {
    const sampleLine =
      settings.language === "mr-IN"
        ? "तुमच्या जवळच्या बस स्टॉपवर जा आणि उपलब्ध मार्गानुसार स्वारगेटकडे प्रवास करा."
        : settings.language === "hi-IN"
          ? "अपने नजदीकी बस स्टॉप पर जाएं और उपलब्ध मार्ग से स्वारगेट की ओर यात्रा करें।"
          : "Go to your nearest bus stop and travel towards Swargate on the available route.";
    void speakText(sampleLine, {
      language: settings.language,
      rate: settings.speechRate,
      preferredVoiceUri: settings.preferredVoiceUri,
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadMsg("Uploading...");
    try {
      const res = await uploadVerifiedDataset(file);
      setUploadMsg(
        `Imported ${res.imported_stops} verified stops and ${res.imported_routes} verified routes.`
      );
      const updated = await fetchDataStatus();
      setDataStatus(updated);
      onDataImported();
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : "Upload failed");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-extrabold text-brand-blue">{t.settingsTitle}</h1>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
        {/* Language */}
        <div>
          <label className="block text-sm font-bold text-slate-800 mb-2">
            {t.languageLabel}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { code: "mr-IN", label: "मराठी (mr-IN)" },
                { code: "hi-IN", label: "हिन्दी (hi-IN)" },
                { code: "en-IN", label: "English (en-IN)" },
              ] as { code: LanguageCode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => onUpdateSettings({ language: opt.code })}
                className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                  settings.language === opt.code
                    ? "border-brand-blue bg-brand-blue text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Voice Mode */}
        <div>
          <label className="block text-sm font-bold text-slate-800 mb-2">
            {t.voiceModeLabel}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "both", label: "Wispr Flow + Browser Mic" },
                { id: "wispr", label: "Wispr Flow Dictation" },
                { id: "browser", label: "Browser Speech API" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ voiceMode: opt.id })}
                className={`rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition ${
                  settings.voiceMode === opt.id
                    ? "border-brand-green bg-brand-green text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Speech Rate & Voice Picker */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <label htmlFor="speech-rate" className="text-sm font-bold text-slate-800">
              {t.speechRateLabel}: {settings.speechRate.toFixed(2)}x
            </label>
            <button
              type="button"
              onClick={handleTestVoice}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-brand-blue hover:bg-blue-100"
            >
              <Volume2 className="h-4 w-4" />
              <span>{t.testVoiceBtn}</span>
            </button>
          </div>
          <input
            id="speech-rate"
            type="range"
            min="0.7"
            max="1.3"
            step="0.05"
            value={settings.speechRate}
            onChange={(e) => onUpdateSettings({ speechRate: parseFloat(e.target.value) })}
            className="w-full accent-brand-blue"
          />

          <div>
            <label htmlFor="tts-voice-select" className="block text-sm font-bold text-slate-800 mb-1.5">
              {t.ttsVoiceLabel}
            </label>
            <select
              id="tts-voice-select"
              value={settings.preferredVoiceUri}
              onChange={(e) => onUpdateSettings({ preferredVoiceUri: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">Auto (Best Marathi / Regional Voice)</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm font-semibold text-slate-800">{t.autoSpeakLabel}</span>
            <input
              type="checkbox"
              checked={settings.autoSpeakGuidance}
              onChange={(e) => onUpdateSettings({ autoSpeakGuidance: e.target.checked })}
              className="h-5 w-5 accent-brand-green"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm font-semibold text-slate-800">{t.largeTextLabel}</span>
            <input
              type="checkbox"
              checked={settings.largeText}
              onChange={(e) => onUpdateSettings({ largeText: e.target.checked })}
              className="h-5 w-5 accent-brand-blue"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm font-semibold text-slate-800">{t.highContrastLabel}</span>
            <input
              type="checkbox"
              checked={settings.highContrast}
              onChange={(e) => onUpdateSettings({ highContrast: e.target.checked })}
              className="h-5 w-5 accent-brand-blue"
            />
          </label>
        </div>
      </section>

      {/* Data Integrity & Verified Dataset Upload */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-brand-blue font-bold">
          <Database className="h-5 w-5" />
          <h2>{t.dataIntegrityTitle}</h2>
        </div>

        {dataStatus && (
          <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <div className="text-slate-500">Verified Stops / Routes</div>
              <div className="text-lg font-extrabold text-brand-green">
                {dataStatus.verified_stops_count} / {dataStatus.verified_routes_count}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <div className="text-slate-500">Sample Demo Stops / Routes</div>
              <div className="text-lg font-extrabold text-amber-700">
                {dataStatus.sample_stops_count} / {dataStatus.sample_routes_count}
              </div>
            </div>
          </div>
        )}

        {geminiConfigured !== null && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
              geminiConfigured
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            <span className="font-bold">Gemini API Key: </span>
            {geminiConfigured
              ? "Configured on backend"
              : "Key not set — running with built-in deterministic multilingual NLU fallback"}
          </div>
        )}

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-blue/40 bg-blue-50/40 px-4 py-4 text-sm font-bold text-brand-blue hover:bg-blue-50">
          <Upload className="h-5 w-5" />
          <span>{t.uploadDatasetLabel}</span>
          <input
            type="file"
            accept=".zip,.geojson,.json,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        {uploadMsg && (
          <p className="text-xs font-semibold text-brand-green">{uploadMsg}</p>
        )}
      </section>
    </div>
  );
};

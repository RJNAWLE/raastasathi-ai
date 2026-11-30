import React, { useState } from "react";
import { LocateFixed, MapPin, Mic, Search, Sparkles } from "lucide-react";
import { LanguageCode, StopDTO } from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";
import { DataIntegrityBanner } from "../components/DataIntegrityBanner";
import { LeafletMap } from "../components/LeafletMap";

interface HomeScreenProps {
  language: LanguageCode;
  queryText: string;
  onQueryChange: (text: string) => void;
  onOpenVoice: () => void;
  onSubmitQuery: (text: string) => void;
  nearbyStops: StopDTO[];
  userLocation: { lat: number; lon: number } | null;
  locationError: string | null;
  onRequestLocation: () => void;
  onSelectManualOrigin: (stop: StopDTO) => void;
  allStops: StopDTO[];
  isLoading: boolean;
  isVerifiedData: boolean;
  disclaimer: string;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  language,
  queryText,
  onQueryChange,
  onOpenVoice,
  onSubmitQuery,
  nearbyStops,
  userLocation,
  locationError,
  onRequestLocation,
  onSelectManualOrigin,
  allStops,
  isLoading,
  isVerifiedData,
  disclaimer,
}) => {
  const t = TRANSLATIONS[language];
  const [manualFilter, setManualFilter] = useState("");
  const [wisprFocused, setWisprFocused] = useState(false);

  const filteredManualStops = allStops
    .filter((s) => {
      if (!manualFilter.trim()) return true;
      const q = manualFilter.toLowerCase();
      return (
        s.name_en.toLowerCase().includes(q) ||
        s.name_mr.toLowerCase().includes(q) ||
        s.aliases.some((a) => a.toLowerCase().includes(q))
      );
    })
    .slice(0, 6);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (queryText.trim()) {
      onSubmitQuery(queryText.trim());
    }
  };

  return (
    <div className="space-y-6">
      <DataIntegrityBanner
        isVerified={isVerifiedData}
        disclaimer={disclaimer}
        language={language}
      />

      {/* Hero Greeting + Large Voice Button */}
      <section className="rounded-3xl bg-gradient-to-br from-brand-blue via-brand-blue-light to-brand-blue-dark p-6 sm:p-8 text-white shadow-lg">
        <div className="mx-auto max-w-2xl text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-blue-50">
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            <span>Pune PMPML Voice Assistant</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold leading-snug">
            {t.greetingTitle}
          </h1>
          <p className="text-sm sm:text-base text-blue-100">{t.greetingSubtitle}</p>

          {/* Large Accessible Microphone CTA */}
          <div className="pt-2 flex flex-col items-center">
            <button
              type="button"
              onClick={onOpenVoice}
              aria-label={t.tapToSpeak}
              className="group relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full bg-brand-green-bright text-white shadow-xl ring-8 ring-emerald-400/30 transition hover:scale-105 hover:bg-emerald-500 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-white"
            >
              <Mic className="h-11 w-11 sm:h-12 sm:w-12" />
            </button>
            <span className="mt-3 text-base font-bold tracking-wide text-white">
              {t.tapToSpeak}
            </span>
          </div>

          {/* Wispr Flow Compatible Focused Input */}
          <form onSubmit={handleSubmit} className="pt-2 text-left">
            <div className="mb-1.5 flex items-center justify-between text-xs text-blue-100">
              <label htmlFor="wispr-home-input" className="font-semibold">
                {t.wisprPromptLabel}
              </label>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  wisprFocused
                    ? "bg-emerald-400/25 text-emerald-100 border border-emerald-300/40"
                    : "bg-white/10 text-blue-100"
                }`}
              >
                Wispr Flow Ready
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="wispr-home-input"
                type="text"
                value={queryText}
                onChange={(e) => onQueryChange(e.target.value)}
                onFocus={() => setWisprFocused(true)}
                onBlur={() => setWisprFocused(false)}
                placeholder={t.inputPlaceholder}
                className="w-full rounded-2xl border-2 border-white/25 bg-white px-4 py-3.5 text-base text-slate-900 placeholder:text-slate-400 shadow-inner focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading || !queryText.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-brand-green-bright px-6 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-emerald-500 disabled:opacity-50"
              >
                <Search className="h-5 w-5" />
                <span>{isLoading ? t.loadingText : t.askAssistantBtn}</span>
              </button>
            </div>
            <p className="mt-1.5 text-xs text-blue-100/90">{t.wisprHint}</p>
          </form>
        </div>
      </section>

      {/* Quick Demo Queries */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
        <h2 className="text-sm font-bold text-brand-blue mb-3">{t.tryExamples}</h2>
        <div className="flex flex-wrap gap-2">
          {t.examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                onQueryChange(ex);
                onSubmitQuery(ex);
              }}
              className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-left text-sm font-medium text-brand-blue transition hover:bg-blue-100"
            >
              “{ex}”
            </button>
          ))}
        </div>
      </section>

      {/* Nearby Stops + Manual Location Fallback + Mini Map */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-brand-blue">
              <MapPin className="h-5 w-5 text-brand-green" />
              <span>{t.nearbyTitle}</span>
            </h2>
            <button
              type="button"
              onClick={onRequestLocation}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-blue-100"
            >
              <LocateFixed className="h-4 w-4" />
              <span>{t.useMyLocation}</span>
            </button>
          </div>

          {locationError && (
            <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
              {locationError} — {t.locationDeniedHint}
            </p>
          )}

          {nearbyStops.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {nearbyStops.map((stop) => (
                <button
                  key={stop.stop_id}
                  type="button"
                  onClick={() => onSelectManualOrigin(stop)}
                  className="flex flex-col rounded-xl border border-slate-200 p-3 text-left transition hover:border-brand-green hover:bg-emerald-50/40"
                >
                  <span className="font-bold text-sm text-slate-900">{stop.name_mr}</span>
                  <span className="text-xs text-slate-600">{stop.name_en}</span>
                  {stop.distance_meters !== null && (
                    <span className="mt-1 text-xs font-semibold text-brand-green">
                      {Math.round(stop.distance_meters)} m ({stop.walking_minutes ?? 1} min)
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              <input
                type="text"
                value={manualFilter}
                onChange={(e) => setManualFilter(e.target.value)}
                placeholder={t.manualStopSearch}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-blue focus:outline-none"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                {filteredManualStops.map((stop) => (
                  <button
                    key={stop.stop_id}
                    type="button"
                    onClick={() => onSelectManualOrigin(stop)}
                    className="flex flex-col rounded-xl border border-slate-200 p-2.5 text-left hover:border-brand-blue hover:bg-blue-50/50"
                  >
                    <span className="font-semibold text-sm text-slate-900">{stop.name_mr}</span>
                    <span className="text-xs text-slate-500">{stop.name_en}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <LeafletMap
            userLocation={userLocation}
            nearbyStops={nearbyStops.length > 0 ? nearbyStops : allStops.slice(0, 8)}
            heightClass="h-64 sm:h-72"
          />
        </div>
      </section>
    </div>
  );
};

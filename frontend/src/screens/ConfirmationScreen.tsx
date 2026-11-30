import React, { useState } from "react";
import { ArrowLeftRight, CheckCircle, MapPin, MessageCircleQuestion, Search } from "lucide-react";
import {
  AIInterpretResponse,
  LanguageCode,
  RoutePreference,
  StopCandidate,
  StopDTO,
} from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";

interface ConfirmationScreenProps {
  language: LanguageCode;
  aiResponse: AIInterpretResponse | null;
  originStop: StopDTO | null;
  destinationStop: StopDTO | null;
  preference: RoutePreference;
  allStops: StopDTO[];
  onSelectOrigin: (stop: StopDTO) => void;
  onSelectDestination: (stop: StopDTO) => void;
  onSwap: () => void;
  onPreferenceChange: (pref: RoutePreference) => void;
  onConfirmSearch: () => void;
  onBackHome: () => void;
  isLoading: boolean;
}

const PREF_KEYS: RoutePreference[] = [
  "simplest",
  "fastest",
  "shorter_walk",
  "lowest_verified_fare",
];

export const ConfirmationScreen: React.FC<ConfirmationScreenProps> = ({
  language,
  aiResponse,
  originStop,
  destinationStop,
  preference,
  allStops,
  onSelectOrigin,
  onSelectDestination,
  onSwap,
  onPreferenceChange,
  onConfirmSearch,
  onBackHome,
  isLoading,
}) => {
  const t = TRANSLATIONS[language];
  const [editingField, setEditingField] = useState<"origin" | "destination" | null>(
    !originStop ? "origin" : !destinationStop ? "destination" : null
  );
  const [filterText, setFilterText] = useState("");

  const matchingStops = allStops.filter((s) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      s.name_en.toLowerCase().includes(q) ||
      s.name_mr.toLowerCase().includes(q) ||
      s.aliases.some((a) => a.toLowerCase().includes(q))
    );
  });

  const handleCandidatePick = (cand: StopCandidate, field: "origin" | "destination") => {
    const found = allStops.find((s) => s.stop_id === cand.stop_id);
    if (!found) return;
    if (field === "origin") onSelectOrigin(found);
    else onSelectDestination(found);
    setEditingField(null);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* AI Follow-up / Reply Card */}
      {aiResponse && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 shadow-sm ${
            aiResponse.needs_followup
              ? "border-amber-200 bg-amber-50 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-950"
          }`}
        >
          {aiResponse.needs_followup ? (
            <MessageCircleQuestion className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
          ) : (
            <CheckCircle className="mt-0.5 h-6 w-6 shrink-0 text-brand-green" />
          )}
          <div className="space-y-2 flex-1">
            <p className="text-base font-semibold">{aiResponse.assistant_reply}</p>
            <p className="text-xs opacity-75">
              AI Mode: {aiResponse.ai_mode === "gemini" ? "Google Gemini" : "Multilingual NLU (Fallback)"}
            </p>
            {aiResponse.warnings.length > 0 && (
              <p className="text-xs font-medium text-amber-800 bg-amber-100/70 rounded-lg px-2.5 py-1 inline-block">
                {aiResponse.warnings[0]}
              </p>
            )}

            {aiResponse.ambiguous_origin_candidates.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {aiResponse.ambiguous_origin_candidates.map((c) => (
                  <button
                    key={c.stop_id}
                    type="button"
                    onClick={() => handleCandidatePick(c, "origin")}
                    className="rounded-xl bg-white border border-amber-300 px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-blue-50"
                  >
                    {c.name_mr} ({c.name_en})
                  </button>
                ))}
              </div>
            )}

            {aiResponse.ambiguous_destination_candidates.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {aiResponse.ambiguous_destination_candidates.map((c) => (
                  <button
                    key={c.stop_id}
                    type="button"
                    onClick={() => handleCandidatePick(c, "destination")}
                    className="rounded-xl bg-white border border-amber-300 px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-blue-50"
                  >
                    {c.name_mr} ({c.name_en})
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-md space-y-5">
        <h1 className="text-xl font-extrabold text-brand-blue">{t.confirmTitle}</h1>

        {/* Origin & Destination Cards */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t.originLabel}
                </span>
                <p className="text-lg font-bold text-slate-900 mt-0.5">
                  {originStop ? `${originStop.name_mr} (${originStop.name_en})` : t.selectStopPlaceholder}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFilterText("");
                  setEditingField(editingField === "origin" ? null : "origin");
                }}
                className="rounded-xl border border-brand-blue/30 bg-white px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-blue-50"
              >
                {t.backToConfirmBtn}
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onSwap}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold text-brand-blue shadow-sm hover:bg-slate-50"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span>{t.swapLabel}</span>
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t.destinationLabel}
                </span>
                <p className="text-lg font-bold text-slate-900 mt-0.5">
                  {destinationStop
                    ? `${destinationStop.name_mr} (${destinationStop.name_en})`
                    : t.selectStopPlaceholder}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFilterText("");
                  setEditingField(editingField === "destination" ? null : "destination");
                }}
                className="rounded-xl border border-brand-blue/30 bg-white px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-blue-50"
              >
                {t.backToConfirmBtn}
              </button>
            </div>
          </div>
        </div>

        {/* Inline Stop Selector Drawer */}
        {editingField && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={t.manualStopSearch}
                className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm focus:border-brand-blue focus:outline-none"
              />
            </div>
            <div className="max-h-52 overflow-y-auto grid gap-2 sm:grid-cols-2">
              {matchingStops.map((stop) => (
                <button
                  key={stop.stop_id}
                  type="button"
                  onClick={() => {
                    if (editingField === "origin") onSelectOrigin(stop);
                    else onSelectDestination(stop);
                    setEditingField(null);
                  }}
                  className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-left hover:border-brand-green hover:bg-emerald-50/50"
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">{stop.name_mr}</div>
                    <div className="text-xs text-slate-500">{stop.name_en}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Preference Pills */}
        <div className="space-y-2">
          <span className="block text-sm font-bold text-slate-700">{t.preferenceLabel}</span>
          <div className="grid grid-cols-2 gap-2">
            {PREF_KEYS.map((pref) => (
              <button
                key={pref}
                type="button"
                onClick={() => onPreferenceChange(pref)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition text-left ${
                  preference === pref
                    ? "border-brand-blue bg-brand-blue text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.preferences[pref]}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-xl border border-slate-300 px-5 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t.navHome}
          </button>

          <button
            type="button"
            disabled={isLoading || !originStop || !destinationStop}
            onClick={onConfirmSearch}
            className="flex-1 sm:flex-none rounded-2xl bg-brand-green px-7 py-4 text-base font-bold text-white shadow-md transition hover:bg-brand-green-bright disabled:opacity-50"
          >
            {isLoading ? t.loadingText : t.findBusRoutesBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

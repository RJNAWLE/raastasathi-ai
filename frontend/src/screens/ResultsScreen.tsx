import React from "react";
import { Bus, Clock, Footprints, Navigation, RefreshCw, ShieldAlert } from "lucide-react";
import {
  LanguageCode,
  RouteAlternativeDTO,
  RouteSearchResponse,
} from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";
import { DataIntegrityBanner } from "../components/DataIntegrityBanner";
import { LeafletMap } from "../components/LeafletMap";

interface ResultsScreenProps {
  language: LanguageCode;
  searchResult: RouteSearchResponse | null;
  selectedJourney: RouteAlternativeDTO | null;
  userLocation: { lat: number; lon: number } | null;
  onSelectJourney: (alt: RouteAlternativeDTO) => void;
  onStartGuidance: (alt: RouteAlternativeDTO) => void;
  onModifySearch: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  language,
  searchResult,
  selectedJourney,
  userLocation,
  onSelectJourney,
  onStartGuidance,
  onModifySearch,
}) => {
  const t = TRANSLATIONS[language];

  if (!searchResult) {
    return null;
  }

  const activeAlt = selectedJourney || searchResult.alternatives[0] || null;

  const getTitle = (alt: RouteAlternativeDTO) => {
    if (language === "mr-IN") return alt.title_mr;
    if (language === "hi-IN") return alt.title_hi;
    return alt.title_en;
  };

  return (
    <div className="space-y-5">
      <DataIntegrityBanner
        isVerified={searchResult.is_verified_data}
        disclaimer={searchResult.disclaimer}
        language={language}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-brand-blue">
            {t.resultsTitle}
          </h1>
          <p className="text-sm text-slate-600">{searchResult.message}</p>
        </div>
        <button
          type="button"
          onClick={onModifySearch}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          <span>{t.backToConfirmBtn}</span>
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Route Cards */}
        <div className="space-y-4 lg:col-span-6">
          {!searchResult.found || searchResult.alternatives.length === 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-3">
              <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
              <h2 className="text-lg font-bold text-amber-950">{t.noRoutesTitle}</h2>
              <p className="text-sm text-amber-900">{searchResult.message}</p>
              <button
                type="button"
                onClick={onModifySearch}
                className="rounded-xl bg-brand-blue px-5 py-2.5 text-sm font-bold text-white"
              >
                {t.backToConfirmBtn}
              </button>
            </div>
          ) : (
            searchResult.alternatives.map((alt, idx) => {
              const isSelected = activeAlt?.journey_id === alt.journey_id;
              return (
                <article
                  key={alt.journey_id}
                  onClick={() => onSelectJourney(alt)}
                  className={`cursor-pointer rounded-2xl border-2 bg-white p-5 shadow-sm transition ${
                    isSelected
                      ? "border-brand-green ring-2 ring-emerald-200"
                      : "border-slate-200 hover:border-brand-blue/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-brand-blue">
                        #{idx + 1} • {t.transfersLabel(alt.transfers)}
                      </span>
                      <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
                        {getTitle(alt)}
                      </h2>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        alt.is_verified
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {alt.is_verified ? t.verifiedBadge : t.sampleBadge}
                    </span>
                  </div>

                  {/* Stops Summary */}
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:text-sm">
                    <div>
                      <span className="text-slate-500 block">{t.originLabel}</span>
                      <span className="font-bold text-slate-900">{alt.boarding_stop.name_mr}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">{t.destinationLabel}</span>
                      <span className="font-bold text-slate-900">{alt.destination_stop.name_mr}</span>
                    </div>
                  </div>

                  {/* Segment Pills */}
                  <div className="mt-3 space-y-1.5">
                    {alt.segments.map((seg, sIdx) => (
                      <div
                        key={sIdx}
                        className="flex items-center gap-2 text-xs sm:text-sm text-slate-700"
                      >
                        {seg.segment_type === "bus" ? (
                          <Bus className="h-4 w-4 shrink-0 text-brand-blue" />
                        ) : (
                          <Footprints className="h-4 w-4 shrink-0 text-orange-600" />
                        )}
                        <span className="font-semibold">
                          {seg.display_code}:
                        </span>
                        <span className="truncate">
                          {seg.from_stop.name_mr} → {seg.to_stop.name_mr}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Metrics */}
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
                    <span>{t.stopsCountLabel(alt.total_stops)}</span>
                    <span>•</span>
                    <span>{t.walkMetersLabel(alt.walking_meters)}</span>
                    {alt.estimated_total_minutes !== null && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {t.sampleEstimateLabel(alt.estimated_total_minutes)}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    {alt.fare_message} •{" "}
                    {alt.realtime_status === "unavailable"
                      ? language === "mr-IN"
                        ? "थेट बस लोकेशन उपलब्ध नाही"
                        : "Live arrivals unavailable"
                      : ""}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectJourney(alt);
                        onStartGuidance(alt);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-brand-green-bright"
                    >
                      <Navigation className="h-4 w-4" />
                      <span>{t.startGuidanceBtn}</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Interactive Leaflet Map */}
        <div className="lg:col-span-6">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm space-y-2">
            <LeafletMap
              userLocation={userLocation}
              originStop={searchResult.origin_stop}
              destinationStop={searchResult.destination_stop}
              selectedAlternative={activeAlt}
              heightClass="h-80 sm:h-[460px]"
            />
            <div className="flex flex-wrap items-center gap-4 px-1 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded bg-brand-blue inline-block" /> Bus Route
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-5 border-t-2 border-dashed border-orange-600 inline-block" /> Walking
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-brand-green inline-block" /> Destination
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

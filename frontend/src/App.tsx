import React, { useEffect, useState } from "react";
import {
  AIInterpretResponse,
  AppScreen,
  LanguageCode,
  RouteAlternativeDTO,
  RoutePreference,
  RouteSearchResponse,
  StopDTO,
  UserSettings,
} from "./types/api";
import {
  fetchDataStatus,
  fetchNearbyStops,
  interpretQuery,
  searchRoutes,
  searchStops,
} from "./services/api";
import { Navbar } from "./components/Navbar";
import { HomeScreen } from "./screens/HomeScreen";
import { VoiceInputScreen } from "./screens/VoiceInputScreen";
import { ConfirmationScreen } from "./screens/ConfirmationScreen";
import { ResultsScreen } from "./screens/ResultsScreen";
import { GuidanceScreen } from "./screens/GuidanceScreen";
import { SettingsScreen } from "./screens/SettingsScreen";

const DEFAULT_LANG =
  (import.meta.env.VITE_APP_DEFAULT_LANGUAGE as LanguageCode) || "mr-IN";

const INITIAL_SETTINGS: UserSettings = {
  language: DEFAULT_LANG,
  voiceMode: "both",
  autoSpeakGuidance: true,
  speechRate: 0.95,
  preferredVoiceUri: "",
  largeText: false,
  highContrast: false,
};

export const App: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings>(INITIAL_SETTINGS);
  const [screen, setScreen] = useState<AppScreen>("home");
  const [queryText, setQueryText] = useState("");
  const [allStops, setAllStops] = useState<StopDTO[]>([]);
  const [nearbyStops, setNearbyStops] = useState<StopDTO[]>([]);
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [aiResponse, setAiResponse] = useState<AIInterpretResponse | null>(null);
  const [originStop, setOriginStop] = useState<StopDTO | null>(null);
  const [destinationStop, setDestinationStop] = useState<StopDTO | null>(null);
  const [preference, setPreference] = useState<RoutePreference>("simplest");

  const [searchResult, setSearchResult] = useState<RouteSearchResponse | null>(null);
  const [selectedJourney, setSelectedJourney] = useState<RouteAlternativeDTO | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isVerifiedData, setIsVerifiedData] = useState(false);
  const [disclaimer, setDisclaimer] = useState(
    "ही केवळ नमुना (Sample Demo) माहिती आहे. अधिकृत PMPML बस क्रमांक व भाडे उपलब्ध नसल्यास ते स्पष्टपणे दर्शवले जातात."
  );

  const refreshCatalog = async () => {
    try {
      const [stops, status] = await Promise.all([searchStops("", 30), fetchDataStatus()]);
      setAllStops(stops);
      setIsVerifiedData(status.active_data_source === "VERIFIED_DATASET");
      setDisclaimer(status.disclaimer);
    } catch {
      // Backend might still be starting in local dev
    }
  };

  useEffect(() => {
    void refreshCatalog();
  }, []);

  const handleRequestLocation = () => {
    setLocationError(null);
    if (!("geolocation" in navigator)) {
      setLocationError("Geolocation is not supported in this browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserLocation(coords);
        try {
          const nearby = await fetchNearbyStops(coords.lat, coords.lon, 6);
          setNearbyStops(nearby.stops);
        } catch (err) {
          setApiError(err instanceof Error ? err.message : "Failed to load nearby stops");
        }
      },
      () => {
        setLocationError(
          settings.language === "mr-IN"
            ? "लोकेशन परवानगी नाकारली आहे"
            : "Location permission denied"
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmitQuery = async (text: string) => {
    setIsLoading(true);
    setApiError(null);
    try {
      const res = await interpretQuery({
        text,
        language: settings.language,
        user_lat: userLocation?.lat ?? null,
        user_lon: userLocation?.lon ?? null,
        current_origin: originStop?.name_en ?? null,
        current_destination: destinationStop?.name_en ?? null,
      });

      setAiResponse(res);
      setPreference(res.preference);

      if (res.origin_stop) setOriginStop(res.origin_stop);
      if (res.destination_stop) setDestinationStop(res.destination_stop);

      if (res.intent === "nearby_stops") {
        if (userLocation) {
          const nearby = await fetchNearbyStops(userLocation.lat, userLocation.lon, 6);
          setNearbyStops(nearby.stops);
        } else {
          handleRequestLocation();
        }
        setScreen("home");
        return;
      }

      setScreen("confirm");
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Unable to connect to RaastaSathi server. Please retry."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmRouteSearch = async () => {
    if (!originStop || !destinationStop) return;
    setIsLoading(true);
    setApiError(null);
    try {
      const res = await searchRoutes({
        origin_stop_id: originStop.stop_id,
        destination_stop_id: destinationStop.stop_id,
        user_lat: userLocation?.lat ?? null,
        user_lon: userLocation?.lon ?? null,
        preference,
        language: settings.language,
        max_alternatives: 3,
      });
      setSearchResult(res);
      setSelectedJourney(res.alternatives[0] ?? null);
      setScreen("results");
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Route search failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectManualOrigin = (stop: StopDTO) => {
    setOriginStop(stop);
    setScreen("confirm");
  };

  return (
    <div
      className={`min-h-screen pb-20 md:pb-8 transition-colors ${
        settings.highContrast ? "bg-white text-black" : "bg-brand-surface text-slate-900"
      } ${settings.largeText ? "text-lg" : ""}`}
    >
      <Navbar
        currentScreen={screen}
        language={settings.language}
        onNavigate={setScreen}
        onLanguageChange={(lang) => setSettings((prev) => ({ ...prev, language: lang }))}
        hasResults={Boolean(searchResult)}
        hasGuidance={Boolean(selectedJourney)}
      />

      <main className="mx-auto max-w-5xl px-4 py-5 sm:py-7">
        {apiError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <span>{apiError}</span>
            <button
              type="button"
              onClick={() => setApiError(null)}
              className="rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold hover:bg-red-200"
            >
              Dismiss
            </button>
          </div>
        )}

        {screen === "home" && (
          <HomeScreen
            language={settings.language}
            queryText={queryText}
            onQueryChange={setQueryText}
            onOpenVoice={() => setScreen("voice")}
            onSubmitQuery={(txt) => void handleSubmitQuery(txt)}
            nearbyStops={nearbyStops}
            userLocation={userLocation}
            locationError={locationError}
            onRequestLocation={handleRequestLocation}
            onSelectManualOrigin={handleSelectManualOrigin}
            allStops={allStops}
            isLoading={isLoading}
            isVerifiedData={isVerifiedData}
            disclaimer={disclaimer}
          />
        )}

        {screen === "voice" && (
          <VoiceInputScreen
            language={settings.language}
            transcript={queryText}
            onTranscriptChange={setQueryText}
            onSubmit={(txt) => void handleSubmitQuery(txt)}
            onBack={() => setScreen("home")}
            autoStart={settings.voiceMode !== "wispr"}
            isLoading={isLoading}
          />
        )}

        {screen === "confirm" && (
          <ConfirmationScreen
            language={settings.language}
            aiResponse={aiResponse}
            originStop={originStop}
            destinationStop={destinationStop}
            preference={preference}
            allStops={allStops}
            onSelectOrigin={setOriginStop}
            onSelectDestination={setDestinationStop}
            onSwap={() => {
              const prevOrig = originStop;
              setOriginStop(destinationStop);
              setDestinationStop(prevOrig);
            }}
            onPreferenceChange={setPreference}
            onConfirmSearch={() => void handleConfirmRouteSearch()}
            onBackHome={() => setScreen("home")}
            isLoading={isLoading}
          />
        )}

        {screen === "results" && (
          <ResultsScreen
            language={settings.language}
            searchResult={searchResult}
            selectedJourney={selectedJourney}
            userLocation={userLocation}
            onSelectJourney={setSelectedJourney}
            onStartGuidance={(alt) => {
              setSelectedJourney(alt);
              setScreen("guidance");
            }}
            onModifySearch={() => setScreen("confirm")}
          />
        )}

        {screen === "guidance" && (
          <GuidanceScreen
            language={settings.language}
            journey={selectedJourney}
            userLocation={userLocation}
            autoSpeak={settings.autoSpeakGuidance}
            speechRate={settings.speechRate}
            preferredVoiceUri={settings.preferredVoiceUri}
            onBackToResults={() => setScreen("results")}
          />
        )}

        {screen === "settings" && (
          <SettingsScreen
            settings={settings}
            onUpdateSettings={(patch) =>
              setSettings((prev) => ({ ...prev, ...patch }))
            }
            onDataImported={() => void refreshCatalog()}
          />
        )}
      </main>
    </div>
  );
};

export default App;

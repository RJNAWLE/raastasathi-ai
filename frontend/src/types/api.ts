export type LanguageCode = "mr-IN" | "hi-IN" | "en-IN";

export type RoutePreference =
  | "simplest"
  | "fastest"
  | "lowest_verified_fare"
  | "shorter_walk";

export type AppScreen =
  | "home"
  | "voice"
  | "confirm"
  | "results"
  | "guidance"
  | "settings";

export interface StopDTO {
  stop_id: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  area_en: string;
  area_mr: string;
  lat: number;
  lon: number;
  aliases: string[];
  distance_meters: number | null;
  walking_minutes: number | null;
  is_verified: boolean;
  data_source: string;
}

export interface StopCandidate {
  stop_id: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  score: number;
}

export interface AIInterpretResponse {
  intent:
    | "find_route"
    | "nearby_stops"
    | "clarify_origin"
    | "clarify_destination"
    | "clarify_ambiguous_stop"
    | "greeting"
    | "help"
    | "unsupported";
  origin_text: string | null;
  destination_text: string | null;
  origin_stop: StopDTO | null;
  destination_stop: StopDTO | null;
  ambiguous_origin_candidates: StopCandidate[];
  ambiguous_destination_candidates: StopCandidate[];
  preference: RoutePreference;
  needs_followup: boolean;
  followup_field: "origin" | "destination" | "both" | null;
  assistant_reply: string;
  detected_language: string;
  ai_mode: "gemini" | "deterministic_fallback";
  warnings: string[];
}

export interface RouteSegmentDTO {
  segment_type: "walk" | "bus";
  route_id: string | null;
  display_code: string | null;
  route_name_en: string | null;
  route_name_mr: string | null;
  route_name_hi: string | null;
  from_stop: StopDTO;
  to_stop: StopDTO;
  intermediate_stops: StopDTO[];
  stop_count: number;
  distance_meters: number;
  estimated_minutes: number | null;
  is_sample_estimate: boolean;
  verified_fare_inr: number | null;
  fare_note: string;
  schedule_note: string;
  polyline: [number, number][];
  is_verified: boolean;
  data_source: string;
}

export interface GuidanceStepDTO {
  step_number: number;
  step_type: "walk" | "board" | "ride" | "transfer" | "alight";
  instruction_mr: string;
  instruction_hi: string;
  instruction_en: string;
  stop_name: string;
  lat: number;
  lon: number;
}

export interface RouteAlternativeDTO {
  journey_id: string;
  title_mr: string;
  title_hi: string;
  title_en: string;
  transfers: number;
  total_stops: number;
  walking_meters: number;
  estimated_total_minutes: number | null;
  is_sample_estimate: boolean;
  verified_fare_inr: number | null;
  fare_status: "verified" | "unavailable";
  fare_message: string;
  schedule_status: "verified" | "unavailable";
  realtime_status: "unavailable";
  is_verified: boolean;
  data_source: string;
  boarding_stop: StopDTO;
  destination_stop: StopDTO;
  segments: RouteSegmentDTO[];
  guidance_steps: GuidanceStepDTO[];
  map_bounds: [number, number][];
}

export interface RouteSearchResponse {
  found: boolean;
  origin_stop: StopDTO | null;
  destination_stop: StopDTO | null;
  alternatives: RouteAlternativeDTO[];
  preference_applied: RoutePreference;
  data_source: string;
  is_verified_data: boolean;
  disclaimer: string;
  message: string;
}

export interface NearbyStopsResponse {
  stops: StopDTO[];
  source_lat: number;
  source_lon: number;
  data_source: string;
  is_verified_data: boolean;
  disclaimer: string;
}

export interface DataStatusResponse {
  verified_stops_count: number;
  verified_routes_count: number;
  sample_stops_count: number;
  sample_routes_count: number;
  active_data_source: string;
  sample_data_enabled: boolean;
  disclaimer: string;
}

export interface UserSettings {
  language: LanguageCode;
  voiceMode: "both" | "wispr" | "browser";
  autoSpeakGuidance: boolean;
  speechRate: number;
  preferredVoiceUri: string;
  largeText: boolean;
  highContrast: boolean;
}

import {
  AIInterpretResponse,
  DataStatusResponse,
  LanguageCode,
  NearbyStopsResponse,
  RoutePreference,
  RouteSearchResponse,
  StopDTO,
} from "../types/api";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`API ${res.status}: ${detail || res.statusText}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function interpretQuery(params: {
  text: string;
  language: LanguageCode;
  user_lat?: number | null;
  user_lon?: number | null;
  current_origin?: string | null;
  current_destination?: string | null;
}): Promise<AIInterpretResponse> {
  return apiFetch<AIInterpretResponse>("/api/ai/interpret", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}

export function searchRoutes(params: {
  origin?: string | null;
  destination?: string | null;
  origin_stop_id?: string | null;
  destination_stop_id?: string | null;
  user_lat?: number | null;
  user_lon?: number | null;
  preference: RoutePreference;
  language: LanguageCode;
  max_alternatives?: number;
}): Promise<RouteSearchResponse> {
  return apiFetch<RouteSearchResponse>("/api/routes/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ max_alternatives: 3, ...params }),
  });
}

export function fetchNearbyStops(lat: number, lon: number, limit = 6): Promise<NearbyStopsResponse> {
  return apiFetch<NearbyStopsResponse>(`/api/stops/nearby?lat=${lat}&lon=${lon}&limit=${limit}`);
}

export function searchStops(q: string, limit = 12): Promise<StopDTO[]> {
  return apiFetch<StopDTO[]>(`/api/stops/search?q=${encodeURIComponent(q)}&limit=${limit}`);
}

export function fetchDataStatus(): Promise<DataStatusResponse> {
  return apiFetch<DataStatusResponse>("/api/data/status");
}

export function fetchHealth(): Promise<{
  status: string;
  gemini_configured: boolean;
  database_backend: string;
}> {
  return apiFetch("/api/health");
}

export async function uploadVerifiedDataset(file: File): Promise<{
  status: string;
  imported_stops: number;
  imported_routes: number;
}> {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch("/api/data/import", {
    method: "POST",
    body: formData,
  });
}

export function requestServerTTS(params: {
  text: string;
  language: LanguageCode;
  include_audio_base64: boolean;
}): Promise<{
  text: string;
  language: string;
  audio_base64: string | null;
  mime_type: string | null;
  provider: string;
}> {
  return apiFetch("/api/tts/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}

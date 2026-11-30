import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";

// Mock Leaflet for JSDOM test environment
vi.mock("leaflet", () => {
  const layerMock = {
    clearLayers: vi.fn(),
    addTo: vi.fn().mockReturnThis(),
  };
  const mapMock = {
    setView: vi.fn().mockReturnThis(),
    fitBounds: vi.fn().mockReturnThis(),
    remove: vi.fn(),
  };
  return {
    default: {
      map: vi.fn(() => mapMock),
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      layerGroup: vi.fn(() => layerMock),
      marker: vi.fn(() => ({ bindPopup: vi.fn().mockReturnThis(), addTo: vi.fn() })),
      circleMarker: vi.fn(() => ({ bindPopup: vi.fn().mockReturnThis(), addTo: vi.fn() })),
      polyline: vi.fn(() => ({ bindPopup: vi.fn().mockReturnThis(), addTo: vi.fn() })),
      divIcon: vi.fn(() => ({})),
      latLngBounds: vi.fn(() => ({})),
    },
  };
});

const SAMPLE_STOPS = [
  {
    stop_id: "STOP_PUNE_STATION",
    name_en: "Pune Station",
    name_mr: "पुणे स्टेशन",
    name_hi: "पुणे स्टेशन",
    area_en: "Station Road",
    area_mr: "स्टेशन रोड",
    lat: 18.5289,
    lon: 73.8744,
    aliases: ["pune station"],
    distance_meters: null,
    walking_minutes: null,
    is_verified: false,
    data_source: "SAMPLE_DEMO",
  },
  {
    stop_id: "STOP_SWARGATE",
    name_en: "Swargate",
    name_mr: "स्वारगेट",
    name_hi: "स्वारगेट",
    area_en: "Swargate",
    area_mr: "स्वारगेट",
    lat: 18.5018,
    lon: 73.8636,
    aliases: ["swargate"],
    distance_meters: null,
    walking_minutes: null,
    is_verified: false,
    data_source: "SAMPLE_DEMO",
  },
];

describe("RaastaSathi AI 6-Screen Flow", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/api/stops/search")) {
          return { ok: true, json: async () => SAMPLE_STOPS };
        }
        if (url.includes("/api/data/status")) {
          return {
            ok: true,
            json: async () => ({
              verified_stops_count: 0,
              verified_routes_count: 0,
              sample_stops_count: 25,
              sample_routes_count: 10,
              active_data_source: "SAMPLE_DEMO",
              sample_data_enabled: true,
              disclaimer: "Sample Demo Data",
            }),
          };
        }
        if (url.includes("/api/ai/interpret")) {
          return {
            ok: true,
            json: async () => ({
              intent: "find_route",
              origin_text: "पुणे स्टेशन",
              destination_text: "स्वारगेट",
              origin_stop: SAMPLE_STOPS[0],
              destination_stop: SAMPLE_STOPS[1],
              ambiguous_origin_candidates: [],
              ambiguous_destination_candidates: [],
              preference: "simplest",
              needs_followup: false,
              followup_field: null,
              assistant_reply: "नक्की! मी उपलब्ध बस मार्ग तपासत आहे.",
              detected_language: "mr-IN",
              ai_mode: "deterministic_fallback",
              warnings: [],
            }),
          };
        }
        if (url.includes("/api/routes/search")) {
          return {
            ok: true,
            json: async () => ({
              found: true,
              origin_stop: SAMPLE_STOPS[0],
              destination_stop: SAMPLE_STOPS[1],
              preference_applied: "simplest",
              data_source: "SAMPLE_DEMO",
              is_verified_data: false,
              disclaimer: "Sample Demo Data",
              message: "१ मार्ग उपलब्ध आहे.",
              alternatives: [
                {
                  journey_id: "j1",
                  title_mr: "थेट मार्ग (DEMO-C1)",
                  title_hi: "सीधा मार्ग (DEMO-C1)",
                  title_en: "Direct Route (DEMO-C1)",
                  transfers: 0,
                  total_stops: 3,
                  walking_meters: 0,
                  estimated_total_minutes: 21,
                  is_sample_estimate: true,
                  verified_fare_inr: null,
                  fare_status: "unavailable",
                  fare_message: "अधिकृत तिकीट दर उपलब्ध नाही",
                  schedule_status: "unavailable",
                  realtime_status: "unavailable",
                  is_verified: false,
                  data_source: "SAMPLE_DEMO",
                  boarding_stop: SAMPLE_STOPS[0],
                  destination_stop: SAMPLE_STOPS[1],
                  segments: [
                    {
                      segment_type: "bus",
                      route_id: "DEMO-C1",
                      display_code: "DEMO-C1",
                      route_name_en: "Pune Station - Swargate",
                      route_name_mr: "पुणे स्टेशन - स्वारगेट",
                      route_name_hi: "पुणे स्टेशन - स्वारगेट",
                      from_stop: SAMPLE_STOPS[0],
                      to_stop: SAMPLE_STOPS[1],
                      intermediate_stops: [],
                      stop_count: 3,
                      distance_meters: 3500,
                      estimated_minutes: 21,
                      is_sample_estimate: true,
                      verified_fare_inr: null,
                      fare_note: "unavailable",
                      schedule_note: "unavailable",
                      polyline: [
                        [18.5289, 73.8744],
                        [18.5018, 73.8636],
                      ],
                      is_verified: false,
                      data_source: "SAMPLE_DEMO",
                    },
                  ],
                  guidance_steps: [
                    {
                      step_number: 1,
                      step_type: "board",
                      instruction_mr: "तुमच्या जवळच्या बस स्टॉपवर जा आणि उपलब्ध मार्गानुसार स्वारगेटकडे प्रवास करा.",
                      instruction_hi: "नजदीकी बस स्टॉप पर जाएं।",
                      instruction_en: "Go to your nearest bus stop.",
                      stop_name: "पुणे स्टेशन",
                      lat: 18.5289,
                      lon: 73.8744,
                    },
                  ],
                  map_bounds: [
                    [18.5, 73.86],
                    [18.53, 73.88],
                  ],
                },
              ],
            }),
          };
        }
        return { ok: true, json: async () => ({}) };
      })
    );
  });

  it("completes the Marathi journey flow from Home to Guidance and language switch", async () => {
    render(<App />);

    // 1. Home screen renders Marathi greeting by default
    expect(screen.getByText(/नमस्कार! आज कुठे जायचं आहे\?/i)).toBeInTheDocument();

    // 2. Submit Marathi query via Wispr-ready input
    const input = screen.getByLabelText(/Wispr Flow/i);
    fireEvent.change(input, {
      target: { value: "मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे." },
    });
    fireEvent.click(screen.getByRole("button", { name: /मार्ग शोधा/i }));

    // 3. Confirmation screen appears with extracted stops
    await waitFor(() => {
      expect(screen.getByText(/प्रवासाची खात्री करा/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /उपलब्ध बस मार्ग पहा/i }));

    // 4. Route Results screen displays route card
    await waitFor(() => {
      expect(screen.getByText(/थेट मार्ग \(DEMO-C1\)/i)).toBeInTheDocument();
    });

    // 5. Navigate to Journey Guidance
    fireEvent.click(screen.getByRole("button", { name: /प्रवास सूचना सुरू करा/i }));
    await waitFor(() => {
      expect(screen.getByText(/टप्प्याटप्प्याने प्रवास सूचना/i)).toBeInTheDocument();
    });

    // 6. Switch language to English via top bar
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByText(/Step-by-Step Journey Guidance/i)).toBeInTheDocument();
  });
});

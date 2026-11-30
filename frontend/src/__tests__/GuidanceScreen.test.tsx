import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GuidanceScreen } from "../screens/GuidanceScreen";
import { RouteAlternativeDTO } from "../types/api";
import * as ttsService from "../services/ttsService";

vi.mock("leaflet", () => {
  const layerMock = { clearLayers: vi.fn(), addTo: vi.fn().mockReturnThis() };
  const mapMock = { setView: vi.fn().mockReturnThis(), fitBounds: vi.fn().mockReturnThis(), remove: vi.fn() };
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

const MOCK_JOURNEY: RouteAlternativeDTO = {
  journey_id: "j-test",
  title_mr: "थेट मार्ग (DEMO-C1)",
  title_hi: "सीधा मार्ग (DEMO-C1)",
  title_en: "Direct Route (DEMO-C1)",
  transfers: 0,
  total_stops: 3,
  walking_meters: 100,
  estimated_total_minutes: 21,
  is_sample_estimate: true,
  verified_fare_inr: null,
  fare_status: "unavailable",
  fare_message: "unavailable",
  schedule_status: "unavailable",
  realtime_status: "unavailable",
  is_verified: false,
  data_source: "SAMPLE_DEMO",
  boarding_stop: {
    stop_id: "S1",
    name_en: "Pune Station",
    name_mr: "पुणे स्टेशन",
    name_hi: "पुणे स्टेशन",
    area_en: "",
    area_mr: "",
    lat: 18.5289,
    lon: 73.8744,
    aliases: [],
    distance_meters: null,
    walking_minutes: null,
    is_verified: false,
    data_source: "SAMPLE_DEMO",
  },
  destination_stop: {
    stop_id: "S2",
    name_en: "Swargate",
    name_mr: "स्वारगेट",
    name_hi: "स्वारगेट",
    area_en: "",
    area_mr: "",
    lat: 18.5018,
    lon: 73.8636,
    aliases: [],
    distance_meters: null,
    walking_minutes: null,
    is_verified: false,
    data_source: "SAMPLE_DEMO",
  },
  segments: [],
  guidance_steps: [
    {
      step_number: 1,
      step_type: "board",
      instruction_mr: "पुणे स्टेशनवरून बस पकडा.",
      instruction_hi: "पुणे स्टेशन से बस पकड़ें।",
      instruction_en: "Board the bus from Pune Station.",
      stop_name: "Pune Station",
      lat: 18.5289,
      lon: 73.8744,
    },
  ],
  map_bounds: [],
};

describe("GuidanceScreen voice controls across Marathi, Hindi, and English", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("supports Play, Pause, Resume, Repeat, and Stop in Hindi and English", async () => {
    const speakSpy = vi.spyOn(ttsService, "speakText").mockResolvedValue();
    const pauseSpy = vi.spyOn(ttsService, "pauseSpeaking").mockImplementation(() => {});
    const resumeSpy = vi.spyOn(ttsService, "resumeSpeaking").mockImplementation(() => {});
    const stopSpy = vi.spyOn(ttsService, "stopSpeaking").mockImplementation(() => {});

    const { rerender } = render(
      <GuidanceScreen
        language="hi-IN"
        journey={MOCK_JOURNEY}
        userLocation={null}
        autoSpeak={false}
        speechRate={1}
        preferredVoiceUri=""
        onBackToResults={vi.fn()}
      />
    );

    // Hindi Play -> Pause -> Resume -> Repeat -> Stop
    fireEvent.click(screen.getByRole("button", { name: "सुनें" }));
    await waitFor(() => expect(speakSpy).toHaveBeenCalledWith("पुणे स्टेशन से बस पकड़ें।", expect.objectContaining({ language: "hi-IN" })));

    fireEvent.click(screen.getByRole("button", { name: "रोकें" }));
    expect(pauseSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "फिर शुरू करें" }));
    expect(resumeSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "दोहराएं" }));
    expect(speakSpy).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "बंद करा".replace("करा", "करें") }));
    expect(stopSpy).toHaveBeenCalled();

    // Switch to English: Play, Repeat, Stop all work with English script
    rerender(
      <GuidanceScreen
        language="en-IN"
        journey={MOCK_JOURNEY}
        userLocation={null}
        autoSpeak={false}
        speechRate={1}
        preferredVoiceUri=""
        onBackToResults={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Play Audio" }));
    await waitFor(() =>
      expect(speakSpy).toHaveBeenLastCalledWith(
        "Board the bus from Pune Station.",
        expect.objectContaining({ language: "en-IN" })
      )
    );

    fireEvent.click(screen.getByRole("button", { name: "Repeat" }));
    expect(speakSpy).toHaveBeenCalledTimes(4);

    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(stopSpy).toHaveBeenCalled();
  });
});

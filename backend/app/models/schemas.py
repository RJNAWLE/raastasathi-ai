"""Pydantic schemas for RaastaSathi AI APIs."""

from enum import Enum
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class LanguageCode(str, Enum):
    MR = "mr-IN"
    HI = "hi-IN"
    EN = "en-IN"


class RoutePreference(str, Enum):
    SIMPLEST = "simplest"
    FASTEST = "fastest"
    LOWEST_VERIFIED_FARE = "lowest_verified_fare"
    SHORTER_WALK = "shorter_walk"


class StopDTO(BaseModel):
    stop_id: str
    name_en: str
    name_mr: str
    name_hi: str = ""
    area_en: str = ""
    area_mr: str = ""
    lat: float
    lon: float
    aliases: List[str] = Field(default_factory=list)
    distance_meters: Optional[float] = None
    walking_minutes: Optional[int] = None
    is_verified: bool = False
    data_source: str = "SAMPLE_DEMO"


class AIInterpretRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)
    language: LanguageCode = LanguageCode.MR
    user_lat: Optional[float] = None
    user_lon: Optional[float] = None
    current_origin: Optional[str] = None
    current_destination: Optional[str] = None
    conversation_history: List[Dict[str, str]] = Field(default_factory=list)


class StopCandidate(BaseModel):
    stop_id: str
    name_en: str
    name_mr: str
    name_hi: str = ""
    score: float


class AIInterpretResponse(BaseModel):
    intent: Literal[
        "find_route",
        "nearby_stops",
        "clarify_origin",
        "clarify_destination",
        "clarify_ambiguous_stop",
        "greeting",
        "help",
        "unsupported",
    ]
    origin_text: Optional[str] = None
    destination_text: Optional[str] = None
    origin_stop: Optional[StopDTO] = None
    destination_stop: Optional[StopDTO] = None
    ambiguous_origin_candidates: List[StopCandidate] = Field(default_factory=list)
    ambiguous_destination_candidates: List[StopCandidate] = Field(default_factory=list)
    preference: RoutePreference = RoutePreference.SIMPLEST
    needs_followup: bool = False
    followup_field: Optional[Literal["origin", "destination", "both"]] = None
    assistant_reply: str
    detected_language: str = "mr-IN"
    ai_mode: Literal["gemini", "deterministic_fallback"] = "deterministic_fallback"
    warnings: List[str] = Field(default_factory=list)


class RouteSearchRequest(BaseModel):
    origin: Optional[str] = None
    destination: Optional[str] = None
    origin_stop_id: Optional[str] = None
    destination_stop_id: Optional[str] = None
    user_lat: Optional[float] = None
    user_lon: Optional[float] = None
    preference: RoutePreference = RoutePreference.SIMPLEST
    language: LanguageCode = LanguageCode.MR
    max_alternatives: int = Field(default=3, ge=1, le=5)


class RouteSegmentDTO(BaseModel):
    segment_type: Literal["walk", "bus"]
    route_id: Optional[str] = None
    display_code: Optional[str] = None
    route_name_en: Optional[str] = None
    route_name_mr: Optional[str] = None
    route_name_hi: Optional[str] = None
    from_stop: StopDTO
    to_stop: StopDTO
    intermediate_stops: List[StopDTO] = Field(default_factory=list)
    stop_count: int = 0
    distance_meters: int = 0
    estimated_minutes: Optional[int] = None
    is_sample_estimate: bool = True
    verified_fare_inr: Optional[float] = None
    fare_note: str
    schedule_note: str
    polyline: List[List[float]] = Field(default_factory=list)
    is_verified: bool = False
    data_source: str = "SAMPLE_DEMO"


class GuidanceStepDTO(BaseModel):
    step_number: int
    step_type: Literal["walk", "board", "ride", "transfer", "alight"]
    instruction_mr: str
    instruction_hi: str
    instruction_en: str
    stop_name: str
    lat: float
    lon: float


class RouteAlternativeDTO(BaseModel):
    journey_id: str
    title_mr: str
    title_hi: str
    title_en: str
    transfers: int
    total_stops: int
    walking_meters: int
    estimated_total_minutes: Optional[int] = None
    is_sample_estimate: bool = True
    verified_fare_inr: Optional[float] = None
    fare_status: Literal["verified", "unavailable"] = "unavailable"
    fare_message: str
    schedule_status: Literal["verified", "unavailable"] = "unavailable"
    realtime_status: Literal["unavailable"] = "unavailable"
    is_verified: bool = False
    data_source: str = "SAMPLE_DEMO"
    boarding_stop: StopDTO
    destination_stop: StopDTO
    segments: List[RouteSegmentDTO]
    guidance_steps: List[GuidanceStepDTO]
    map_bounds: List[List[float]] = Field(default_factory=list)


class RouteSearchResponse(BaseModel):
    found: bool
    origin_stop: Optional[StopDTO] = None
    destination_stop: Optional[StopDTO] = None
    alternatives: List[RouteAlternativeDTO] = Field(default_factory=list)
    preference_applied: RoutePreference
    data_source: str
    is_verified_data: bool
    disclaimer: str
    message: str


class NearbyStopsResponse(BaseModel):
    stops: List[StopDTO]
    source_lat: float
    source_lon: float
    data_source: str
    is_verified_data: bool
    disclaimer: str


class VoiceTranscribeResponse(BaseModel):
    transcript: str
    language: str
    provider: Literal["gemini_audio", "unavailable"]
    confidence_note: str


class TTSSpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    language: LanguageCode = LanguageCode.MR
    include_audio_base64: bool = False


class TTSSpeakResponse(BaseModel):
    text: str
    language: str
    audio_base64: Optional[str] = None
    mime_type: Optional[str] = None
    provider: Literal["gtts", "browser_speech_synthesis"]
    note: str


class DataStatusResponse(BaseModel):
    verified_stops_count: int
    verified_routes_count: int
    sample_stops_count: int
    sample_routes_count: int
    active_data_source: str
    sample_data_enabled: bool
    disclaimer: str


class HealthResponse(BaseModel):
    status: str
    app_name: str
    database_backend: str
    gemini_configured: bool
    active_data_source: str
    stops_loaded: int
    routes_loaded: int
    details: Dict[str, Any] = Field(default_factory=dict)

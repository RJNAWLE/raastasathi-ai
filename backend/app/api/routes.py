"""FastAPI REST endpoints for RaastaSathi AI."""

from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.database import database_backend, get_db
from app.db.models import QueryLog
from app.models.schemas import (
    AIInterpretRequest,
    AIInterpretResponse,
    DataStatusResponse,
    HealthResponse,
    LanguageCode,
    NearbyStopsResponse,
    RouteSearchRequest,
    RouteSearchResponse,
    StopDTO,
    TTSSpeakRequest,
    TTSSpeakResponse,
    VoiceTranscribeResponse,
)
from app.services.ai_service import ai_service
from app.services.importers import (
    ImportedDataset,
    parse_geojson,
    parse_gtfs_zip,
    parse_routes_csv,
    parse_stops_csv,
)
from app.services.route_engine import route_engine
from app.services.transport_data import transport_data_service
from app.services.tts_service import synthesize_tts
from app.services.voice_service import transcribe_audio_bytes

router = APIRouter(prefix="/api", tags=["raastasathi"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    settings = get_settings()
    stops, routes, is_verified, data_source = transport_data_service.get_active_catalog()
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        database_backend=database_backend,
        gemini_configured=bool(settings.gemini_api_key.strip()),
        active_data_source=data_source,
        stops_loaded=len(stops),
        routes_loaded=len(routes),
        details={
            "verified_data_active": is_verified,
            "sample_demo_enabled": settings.allow_sample_demo_data,
        },
    )


@router.post("/ai/interpret", response_model=AIInterpretResponse)
async def interpret_query(
    req: AIInterpretRequest,
    db: Session = Depends(get_db),
) -> AIInterpretResponse:
    result = await ai_service.interpret(req)
    _, _, _, data_source = transport_data_service.get_active_catalog()
    try:
        db.add(
            QueryLog(
                language=req.language.value,
                intent=result.intent,
                origin_stop_id=result.origin_stop.stop_id if result.origin_stop else None,
                destination_stop_id=result.destination_stop.stop_id if result.destination_stop else None,
                data_source_used=data_source,
            )
        )
        db.commit()
    except Exception:
        db.rollback()
    return result


@router.post("/routes/search", response_model=RouteSearchResponse)
def search_routes(
    req: RouteSearchRequest,
    db: Session = Depends(get_db),
) -> RouteSearchResponse:
    response = route_engine.search_routes(req)
    try:
        db.add(
            QueryLog(
                language=req.language.value,
                intent="route_search",
                origin_stop_id=response.origin_stop.stop_id if response.origin_stop else None,
                destination_stop_id=response.destination_stop.stop_id if response.destination_stop else None,
                data_source_used=response.data_source,
            )
        )
        db.commit()
    except Exception:
        db.rollback()
    return response


@router.get("/stops/nearby", response_model=NearbyStopsResponse)
def nearby_stops(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    limit: int = Query(default=6, ge=1, le=20),
    radius_meters: float = Query(default=5000.0, ge=100.0, le=50000.0),
) -> NearbyStopsResponse:
    _, _, is_verified, data_source = transport_data_service.get_active_catalog()
    stops = transport_data_service.get_nearby_stops(lat, lon, limit=limit, radius_meters=radius_meters)
    disclaimer = (
        "Verified stop coordinates loaded."
        if is_verified
        else transport_data_service.sample_disclaimer_mr
    )
    return NearbyStopsResponse(
        stops=stops,
        source_lat=lat,
        source_lon=lon,
        data_source=data_source,
        is_verified_data=is_verified,
        disclaimer=disclaimer,
    )


@router.get("/stops/search", response_model=List[StopDTO])
def search_stops(
    q: str = Query(default="", max_length=120),
    limit: int = Query(default=10, ge=1, le=30),
) -> List[StopDTO]:
    return transport_data_service.search_stops_text(q, limit=limit)


@router.post("/voice/transcribe", response_model=VoiceTranscribeResponse)
async def voice_transcribe(
    audio: UploadFile = File(...),
    language: LanguageCode = Form(default=LanguageCode.MR),
) -> VoiceTranscribeResponse:
    raw = await audio.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio upload.")
    return await transcribe_audio_bytes(raw, audio.content_type or "audio/webm", language)


@router.post("/tts/speak", response_model=TTSSpeakResponse)
def tts_speak(req: TTSSpeakRequest) -> TTSSpeakResponse:
    return synthesize_tts(req)


@router.get("/data/status", response_model=DataStatusResponse)
def data_status() -> DataStatusResponse:
    settings = get_settings()
    _, _, is_verified, active_source = transport_data_service.get_active_catalog()
    return DataStatusResponse(
        verified_stops_count=len(transport_data_service.verified_stops),
        verified_routes_count=len(transport_data_service.verified_routes),
        sample_stops_count=len(transport_data_service.sample_stops),
        sample_routes_count=len(transport_data_service.sample_routes),
        active_data_source=active_source,
        sample_data_enabled=settings.allow_sample_demo_data,
        disclaimer=(
            "Verified dataset active."
            if is_verified
            else transport_data_service.sample_disclaimer_en
        ),
    )


@router.post("/data/import")
async def import_verified_transport_data(
    file: UploadFile = File(...),
    dataset_type: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
):
    """Import verified GTFS (.zip), GeoJSON (.geojson), or CSV (stops/routes) data."""
    raw = await file.read()
    filename = (file.filename or "").lower()
    kind = (dataset_type or "").lower()

    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        if filename.endswith(".zip") or kind == "gtfs":
            dataset = parse_gtfs_zip(raw, is_verified=True)
        elif filename.endswith(".geojson") or filename.endswith(".json") or kind == "geojson":
            dataset = parse_geojson(raw.decode("utf-8"), is_verified=True)
        elif filename.endswith(".csv"):
            text = raw.decode("utf-8")
            if kind == "routes" or "route_id" in text.splitlines()[0]:
                dataset = ImportedDataset(routes=parse_routes_csv(text, is_verified=True))
            else:
                dataset = ImportedDataset(stops=parse_stops_csv(text, is_verified=True))
        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported format. Upload a GTFS .zip, .geojson, or .csv file.",
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse transport dataset: {exc}") from exc

    summary = transport_data_service.import_verified_dataset(dataset, db=db)
    return {
        "status": "imported",
        "data_source": "VERIFIED_DATASET",
        **summary,
    }

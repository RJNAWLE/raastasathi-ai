"""Transport data service maintaining strict separation between verified and sample data."""

import json
import logging
import re
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import RouteRecord, StopRecord
from app.models.schemas import StopCandidate, StopDTO
from app.services.importers import (
    ImportedDataset,
    InternalRoute,
    InternalStop,
    load_verified_directory,
)
from app.services.maps_service import estimate_walk_minutes, haversine_meters

logger = logging.getLogger(__name__)

# Common Marathi postposition suffixes attached to place names in natural speech
_MARATHI_SUFFIXES = (
    "वरून",
    "वरुन",
    "पासून",
    "पासुन",
    "मधून",
    "मधुन",
    "कडे",
    "पर्यंत",
    "ला",
    "ना",
    "varun",
    "warun",
    "pasun",
    "madhun",
    "kade",
    "paryant",
    "la",
)


def normalize_place_text(text: str) -> str:
    """Normalize Devanagari/Romanized stop query and strip common Marathi case suffixes."""
    cleaned = unicodedata.normalize("NFC", text or "").strip().lower()
    cleaned = re.sub(r"[?!.,।\"'()]+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    tokens = cleaned.split(" ")
    normalized_tokens: List[str] = []
    for token in tokens:
        stripped = token
        for suffix in _MARATHI_SUFFIXES:
            if len(stripped) > len(suffix) + 2 and stripped.endswith(suffix):
                stripped = stripped[: -len(suffix)]
                break
        normalized_tokens.append(stripped)
    return " ".join(normalized_tokens).strip()


class TransportDataService:
    """In-memory + DB-backed repository with strict verified vs sample data separation."""

    def __init__(self) -> None:
        self.verified_stops: Dict[str, InternalStop] = {}
        self.verified_routes: Dict[str, InternalRoute] = {}
        self.sample_stops: Dict[str, InternalStop] = {}
        self.sample_routes: Dict[str, InternalRoute] = {}
        self.sample_disclaimer_en: str = (
            "Sample demonstration data only. Live PMPML bus numbers, schedules, and fares are unavailable."
        )
        self.sample_disclaimer_mr: str = (
            "ही केवळ नमुना (Sample Demo) माहिती आहे. अधिकृत बस क्रमांक, वेळापत्रक व भाडे उपलब्ध नाही."
        )

    def load_all(self, db: Optional[Session] = None) -> None:
        """Load verified datasets first, then clearly-labelled sample demo data."""
        settings = get_settings()
        self.verified_stops.clear()
        self.verified_routes.clear()
        self.sample_stops.clear()
        self.sample_routes.clear()

        verified_dir = Path(settings.verified_data_dir)
        verified_dataset = load_verified_directory(verified_dir)
        self._register_dataset(verified_dataset, is_verified=True)

        if settings.allow_sample_demo_data:
            sample_path = Path(settings.sample_data_path)
            if sample_path.exists():
                self._load_sample_json(sample_path)
            else:
                logger.warning("Sample data file not found at %s", sample_path)

        if db is not None:
            self._sync_to_db(db)

    def _load_sample_json(self, path: Path) -> None:
        raw = json.loads(path.read_text(encoding="utf-8"))
        meta = raw.get("metadata") or {}
        self.sample_disclaimer_en = meta.get("disclaimer_en", self.sample_disclaimer_en)
        self.sample_disclaimer_mr = meta.get("disclaimer_mr", self.sample_disclaimer_mr)

        stops = [
            InternalStop(
                stop_id=item["stop_id"],
                name_en=item["name_en"],
                name_mr=item["name_mr"],
                name_hi=item.get("name_hi", item["name_mr"]),
                area_en=item.get("area_en", ""),
                area_mr=item.get("area_mr", ""),
                lat=float(item["lat"]),
                lon=float(item["lon"]),
                aliases=item.get("aliases", []),
                is_verified=False,
                data_source="SAMPLE_DEMO",
            )
            for item in raw.get("stops", [])
        ]
        routes = [
            InternalRoute(
                route_id=item["route_id"],
                display_code=item["display_code"],
                name_en=item["name_en"],
                name_mr=item["name_mr"],
                name_hi=item.get("name_hi", item["name_mr"]),
                stops=item["stops"],
                bidirectional=bool(item.get("bidirectional", True)),
                avg_segment_minutes=int(item.get("avg_segment_minutes", 7)),
                verified_fare_inr=item.get("verified_fare_inr"),
                fare_note_en=item.get("fare_note_en", "Official fare unavailable in sample demo dataset"),
                fare_note_mr=item.get("fare_note_mr", "नमुना डेटासेटमध्ये अधिकृत तिकीट दर उपलब्ध नाही"),
                schedule_note_en=item.get("schedule_note_en", "Live schedule unavailable in sample demo dataset"),
                schedule_note_mr=item.get("schedule_note_mr", "नमुना डेटासेटमध्ये थेट वेळापत्रक उपलब्ध नाही"),
                is_verified=False,
                data_source="SAMPLE_DEMO",
            )
            for item in raw.get("routes", [])
        ]
        self._register_dataset(ImportedDataset(stops=stops, routes=routes), is_verified=False)

    def _register_dataset(self, dataset: ImportedDataset, is_verified: bool) -> None:
        stop_map = self.verified_stops if is_verified else self.sample_stops
        route_map = self.verified_routes if is_verified else self.sample_routes
        for stop in dataset.stops:
            stop_map[stop.stop_id] = stop
        for route in dataset.routes:
            route_map[route.route_id] = route

    def import_verified_dataset(self, dataset: ImportedDataset, db: Optional[Session] = None) -> Dict[str, int]:
        """Register runtime-imported verified GTFS/CSV/GeoJSON records."""
        self._register_dataset(dataset, is_verified=True)
        if db is not None:
            self._sync_to_db(db)
        return {
            "imported_stops": len(dataset.stops),
            "imported_routes": len(dataset.routes),
        }

    def _sync_to_db(self, db: Session) -> None:
        """Upsert active stops and routes into SQLAlchemy database."""
        try:
            all_stops = list(self.sample_stops.values()) + list(self.verified_stops.values())
            for s in all_stops:
                existing = db.query(StopRecord).filter_by(stop_id=s.stop_id).first()
                if existing:
                    existing.name_en = s.name_en
                    existing.name_mr = s.name_mr
                    existing.name_hi = s.name_hi
                    existing.lat = s.lat
                    existing.lon = s.lon
                    existing.aliases_json = json.dumps(s.aliases, ensure_ascii=False)
                    existing.is_verified = s.is_verified
                    existing.data_source = s.data_source
                else:
                    db.add(
                        StopRecord(
                            stop_id=s.stop_id,
                            name_en=s.name_en,
                            name_mr=s.name_mr,
                            name_hi=s.name_hi,
                            area_en=s.area_en,
                            area_mr=s.area_mr,
                            lat=s.lat,
                            lon=s.lon,
                            aliases_json=json.dumps(s.aliases, ensure_ascii=False),
                            is_verified=s.is_verified,
                            data_source=s.data_source,
                        )
                    )

            all_routes = list(self.sample_routes.values()) + list(self.verified_routes.values())
            for r in all_routes:
                existing_r = db.query(RouteRecord).filter_by(route_id=r.route_id).first()
                if existing_r:
                    existing_r.display_code = r.display_code
                    existing_r.name_en = r.name_en
                    existing_r.name_mr = r.name_mr
                    existing_r.stops_json = json.dumps(r.stops)
                    existing_r.verified_fare_inr = r.verified_fare_inr
                    existing_r.is_verified = r.is_verified
                    existing_r.data_source = r.data_source
                else:
                    db.add(
                        RouteRecord(
                            route_id=r.route_id,
                            display_code=r.display_code,
                            name_en=r.name_en,
                            name_mr=r.name_mr,
                            name_hi=r.name_hi,
                            stops_json=json.dumps(r.stops),
                            bidirectional=r.bidirectional,
                            avg_segment_minutes=r.avg_segment_minutes,
                            verified_fare_inr=r.verified_fare_inr,
                            is_verified=r.is_verified,
                            data_source=r.data_source,
                        )
                    )
            db.commit()
        except Exception as exc:
            db.rollback()
            logger.warning("Database sync skipped due to error: %s", exc)

    def has_verified_data(self) -> bool:
        return bool(self.verified_stops and self.verified_routes)

    def get_active_catalog(self) -> Tuple[Dict[str, InternalStop], Dict[str, InternalRoute], bool, str]:
        """Return active (stops, routes, is_verified, data_source) preferring verified data."""
        if self.has_verified_data():
            return self.verified_stops, self.verified_routes, True, "VERIFIED_DATASET"
        return self.sample_stops, self.sample_routes, False, "SAMPLE_DEMO"

    def to_stop_dto(
        self,
        stop: InternalStop,
        distance_meters: Optional[float] = None,
    ) -> StopDTO:
        walk_min = estimate_walk_minutes(distance_meters) if distance_meters is not None else None
        return StopDTO(
            stop_id=stop.stop_id,
            name_en=stop.name_en,
            name_mr=stop.name_mr,
            name_hi=stop.name_hi,
            area_en=stop.area_en,
            area_mr=stop.area_mr,
            lat=stop.lat,
            lon=stop.lon,
            aliases=stop.aliases,
            distance_meters=round(distance_meters, 1) if distance_meters is not None else None,
            walking_minutes=walk_min,
            is_verified=stop.is_verified,
            data_source=stop.data_source,
        )

    def get_nearby_stops(self, lat: float, lon: float, limit: int = 6, radius_meters: float = 5000.0) -> List[StopDTO]:
        """Return stops sorted by Haversine distance from (lat, lon)."""
        stops, _, _, _ = self.get_active_catalog()
        scored: List[Tuple[float, InternalStop]] = []
        for stop in stops.values():
            dist = haversine_meters(lat, lon, stop.lat, stop.lon)
            if dist <= radius_meters or len(scored) < limit:
                scored.append((dist, stop))
        scored.sort(key=lambda item: item[0])
        return [self.to_stop_dto(stop, dist) for dist, stop in scored[:limit]]

    def resolve_stop_query(self, query: str) -> Tuple[Optional[InternalStop], List[StopCandidate]]:
        """Match a stop name in Marathi, Hindi, English, or Romanized Marathi.

        Returns (exact_or_confident_stop, candidates_if_ambiguous_or_close).
        """
        if not query or not query.strip():
            return None, []

        stops, _, _, _ = self.get_active_catalog()
        norm_query = normalize_place_text(query)
        if not norm_query:
            return None, []

        scored: List[Tuple[float, InternalStop]] = []
        for stop in stops.values():
            terms = [stop.name_en, stop.name_mr, stop.name_hi, stop.area_en, stop.area_mr, *stop.aliases]
            best = 0.0
            for term in terms:
                norm_term = normalize_place_text(term)
                if not norm_term:
                    continue
                if norm_query == norm_term:
                    best = max(best, 1.0)
                elif norm_query in norm_term or norm_term in norm_query:
                    overlap_ratio = min(len(norm_query), len(norm_term)) / max(len(norm_query), len(norm_term))
                    best = max(best, 0.80 + 0.16 * overlap_ratio)
                else:
                    ratio = SequenceMatcher(None, norm_query, norm_term).ratio()
                    best = max(best, ratio)
            if best >= 0.52:
                scored.append((best, stop))

        scored.sort(key=lambda item: item[0], reverse=True)
        if not scored:
            return None, []

        top_score, top_stop = scored[0]
        candidates = [
            StopCandidate(
                stop_id=s.stop_id,
                name_en=s.name_en,
                name_mr=s.name_mr,
                name_hi=s.name_hi,
                score=round(sc, 3),
            )
            for sc, s in scored[:4]
        ]

        # If confident match clearly leads runner-up or is exact match
        if top_score >= 0.84:
            if len(scored) > 1 and (top_score - scored[1][0]) < 0.04 and top_score < 0.97:
                return None, candidates
            return top_stop, candidates

        if top_score >= 0.68 and (len(scored) == 1 or (top_score - scored[1][0]) >= 0.12):
            return top_stop, candidates

        return None, candidates

    def search_stops_text(self, query: str, limit: int = 8) -> List[StopDTO]:
        """Autocomplete search across active stops."""
        stops, _, _, _ = self.get_active_catalog()
        if not query.strip():
            return [self.to_stop_dto(s) for s in list(stops.values())[:limit]]
        _, candidates = self.resolve_stop_query(query)
        matched_ids = [c.stop_id for c in candidates]
        results = [self.to_stop_dto(stops[sid]) for sid in matched_ids if sid in stops]
        if not results:
            norm_q = normalize_place_text(query)
            for s in stops.values():
                haystack = " ".join([s.name_en, s.name_mr, s.name_hi, *s.aliases]).lower()
                if norm_q in haystack:
                    results.append(self.to_stop_dto(s))
        return results[:limit]


transport_data_service = TransportDataService()

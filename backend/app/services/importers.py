"""Importers for CSV, GeoJSON, and GTFS PMPML transport datasets."""

import csv
import io
import json
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional


@dataclass
class InternalStop:
    stop_id: str
    name_en: str
    name_mr: str
    name_hi: str
    area_en: str
    area_mr: str
    lat: float
    lon: float
    aliases: List[str] = field(default_factory=list)
    is_verified: bool = False
    data_source: str = "SAMPLE_DEMO"


@dataclass
class InternalRoute:
    route_id: str
    display_code: str
    name_en: str
    name_mr: str
    name_hi: str
    stops: List[str]
    bidirectional: bool = True
    avg_segment_minutes: int = 7
    verified_fare_inr: Optional[float] = None
    fare_note_en: str = "Official fare unavailable"
    fare_note_mr: str = "अधिकृत तिकीट दर उपलब्ध नाही"
    schedule_note_en: str = "Live schedule unavailable"
    schedule_note_mr: str = "थेट वेळापत्रक उपलब्ध नाही"
    is_verified: bool = False
    data_source: str = "SAMPLE_DEMO"


@dataclass
class ImportedDataset:
    stops: List[InternalStop] = field(default_factory=list)
    routes: List[InternalRoute] = field(default_factory=list)


def _parse_optional_float(value: Optional[str]) -> Optional[float]:
    if value is None or str(value).strip() == "":
        return None
    try:
        return float(value)
    except ValueError:
        return None


def parse_stops_csv(content: str, is_verified: bool = True) -> List[InternalStop]:
    """Parse stops from CSV text with columns: stop_id,name_en,name_mr,lat,lon,aliases."""
    reader = csv.DictReader(io.StringIO(content))
    stops: List[InternalStop] = []
    source = "VERIFIED_DATASET" if is_verified else "SAMPLE_DEMO"
    for row in reader:
        stop_id = (row.get("stop_id") or "").strip()
        if not stop_id:
            continue
        lat = _parse_optional_float(row.get("lat") or row.get("stop_lat"))
        lon = _parse_optional_float(row.get("lon") or row.get("stop_lon"))
        if lat is None or lon is None:
            continue
        name_en = (row.get("name_en") or row.get("stop_name") or stop_id).strip()
        name_mr = (row.get("name_mr") or name_en).strip()
        name_hi = (row.get("name_hi") or name_mr).strip()
        raw_aliases = (row.get("aliases") or "").strip()
        aliases = [a.strip() for a in raw_aliases.split("|") if a.strip()]
        stops.append(
            InternalStop(
                stop_id=stop_id,
                name_en=name_en,
                name_mr=name_mr,
                name_hi=name_hi,
                area_en=(row.get("area_en") or "").strip(),
                area_mr=(row.get("area_mr") or "").strip(),
                lat=lat,
                lon=lon,
                aliases=aliases,
                is_verified=is_verified,
                data_source=source,
            )
        )
    return stops


def parse_routes_csv(content: str, is_verified: bool = True) -> List[InternalRoute]:
    """Parse routes from CSV text with columns: route_id,display_code,name_en,name_mr,stops,verified_fare_inr."""
    reader = csv.DictReader(io.StringIO(content))
    routes: List[InternalRoute] = []
    source = "VERIFIED_DATASET" if is_verified else "SAMPLE_DEMO"
    for row in reader:
        route_id = (row.get("route_id") or "").strip()
        stop_list = [s.strip() for s in (row.get("stops") or "").split("|") if s.strip()]
        if not route_id or len(stop_list) < 2:
            continue
        display_code = (row.get("display_code") or row.get("route_short_name") or route_id).strip()
        name_en = (row.get("name_en") or row.get("route_long_name") or display_code).strip()
        name_mr = (row.get("name_mr") or name_en).strip()
        fare = _parse_optional_float(row.get("verified_fare_inr"))
        bidir = (row.get("bidirectional") or "true").strip().lower() != "false"
        routes.append(
            InternalRoute(
                route_id=route_id,
                display_code=display_code,
                name_en=name_en,
                name_mr=name_mr,
                name_hi=(row.get("name_hi") or name_mr).strip(),
                stops=stop_list,
                bidirectional=bidir,
                verified_fare_inr=fare,
                fare_note_en=f"Verified fare: ₹{fare:.0f}" if fare is not None else "Verified fare unavailable",
                fare_note_mr=f"सत्यापित तिकीट दर: ₹{fare:.0f}" if fare is not None else "सत्यापित तिकीट दर उपलब्ध नाही",
                schedule_note_en="Static verified route sequence; live arrival unavailable",
                schedule_note_mr="सत्यापित मार्ग क्रम; थेट आगमन वेळ उपलब्ध नाही",
                is_verified=is_verified,
                data_source=source,
            )
        )
    return routes


def parse_geojson(content: str, is_verified: bool = True) -> ImportedDataset:
    """Parse GeoJSON FeatureCollection containing Point stops and LineString routes."""
    payload = json.loads(content)
    features = payload.get("features", [])
    dataset = ImportedDataset()
    source = "VERIFIED_DATASET" if is_verified else "SAMPLE_DEMO"

    for feat in features:
        geom = feat.get("geometry") or {}
        props = feat.get("properties") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates")

        if gtype == "Point" and isinstance(coords, list) and len(coords) >= 2:
            lon, lat = float(coords[0]), float(coords[1])
            stop_id = str(props.get("stop_id") or props.get("id") or "").strip()
            if not stop_id:
                continue
            name_en = str(props.get("name_en") or props.get("name") or stop_id)
            name_mr = str(props.get("name_mr") or name_en)
            aliases = props.get("aliases") if isinstance(props.get("aliases"), list) else []
            dataset.stops.append(
                InternalStop(
                    stop_id=stop_id,
                    name_en=name_en,
                    name_mr=name_mr,
                    name_hi=str(props.get("name_hi") or name_mr),
                    area_en=str(props.get("area_en") or ""),
                    area_mr=str(props.get("area_mr") or ""),
                    lat=lat,
                    lon=lon,
                    aliases=[str(a) for a in aliases],
                    is_verified=is_verified,
                    data_source=source,
                )
            )
        elif gtype == "LineString":
            route_id = str(props.get("route_id") or props.get("id") or "").strip()
            stop_ids = props.get("stop_ids") or props.get("stops") or []
            if not route_id or not isinstance(stop_ids, list) or len(stop_ids) < 2:
                continue
            fare = _parse_optional_float(props.get("verified_fare_inr"))
            name_en = str(props.get("name_en") or props.get("name") or route_id)
            name_mr = str(props.get("name_mr") or name_en)
            dataset.routes.append(
                InternalRoute(
                    route_id=route_id,
                    display_code=str(props.get("display_code") or route_id),
                    name_en=name_en,
                    name_mr=name_mr,
                    name_hi=str(props.get("name_hi") or name_mr),
                    stops=[str(s) for s in stop_ids],
                    bidirectional=bool(props.get("bidirectional", True)),
                    verified_fare_inr=fare,
                    fare_note_en=f"Verified fare: ₹{fare:.0f}" if fare is not None else "Verified fare unavailable",
                    fare_note_mr=f"सत्यापित तिकीट दर: ₹{fare:.0f}" if fare is not None else "सत्यापित तिकीट दर उपलब्ध नाही",
                    is_verified=is_verified,
                    data_source=source,
                )
            )

    return dataset


def parse_gtfs_files(files: Dict[str, str], is_verified: bool = True) -> ImportedDataset:
    """Parse GTFS text tables (stops.txt, routes.txt, trips.txt, stop_times.txt)."""
    dataset = ImportedDataset()
    source = "VERIFIED_DATASET" if is_verified else "SAMPLE_DEMO"

    if "stops.txt" in files:
        for row in csv.DictReader(io.StringIO(files["stops.txt"])):
            stop_id = (row.get("stop_id") or "").strip()
            lat = _parse_optional_float(row.get("stop_lat"))
            lon = _parse_optional_float(row.get("stop_lon"))
            if not stop_id or lat is None or lon is None:
                continue
            stop_name = (row.get("stop_name") or stop_id).strip()
            dataset.stops.append(
                InternalStop(
                    stop_id=stop_id,
                    name_en=stop_name,
                    name_mr=(row.get("stop_name_mr") or stop_name).strip(),
                    name_hi=(row.get("stop_name_hi") or stop_name).strip(),
                    area_en=(row.get("stop_desc") or "").strip(),
                    area_mr="",
                    lat=lat,
                    lon=lon,
                    aliases=[stop_name.lower()],
                    is_verified=is_verified,
                    data_source=source,
                )
            )

    route_meta: Dict[str, Dict[str, str]] = {}
    if "routes.txt" in files:
        for row in csv.DictReader(io.StringIO(files["routes.txt"])):
            rid = (row.get("route_id") or "").strip()
            if rid:
                route_meta[rid] = row

    trip_to_route: Dict[str, str] = {}
    if "trips.txt" in files:
        for row in csv.DictReader(io.StringIO(files["trips.txt"])):
            tid = (row.get("trip_id") or "").strip()
            rid = (row.get("route_id") or "").strip()
            if tid and rid:
                trip_to_route[tid] = rid

    trip_stops: Dict[str, List[tuple]] = {}
    if "stop_times.txt" in files:
        for row in csv.DictReader(io.StringIO(files["stop_times.txt"])):
            tid = (row.get("trip_id") or "").strip()
            sid = (row.get("stop_id") or "").strip()
            seq = int(row.get("stop_sequence") or 0)
            if tid and sid:
                trip_stops.setdefault(tid, []).append((seq, sid))

    seen_route_patterns = set()
    for tid, seq_list in trip_stops.items():
        rid = trip_to_route.get(tid)
        if not rid:
            continue
        seq_list.sort(key=lambda item: item[0])
        ordered_stops = [sid for _, sid in seq_list]
        if len(ordered_stops) < 2:
            continue
        pattern_key = (rid, tuple(ordered_stops))
        if pattern_key in seen_route_patterns:
            continue
        seen_route_patterns.add(pattern_key)

        meta = route_meta.get(rid, {})
        short_name = (meta.get("route_short_name") or rid).strip()
        long_name = (meta.get("route_long_name") or short_name).strip()
        dataset.routes.append(
            InternalRoute(
                route_id=f"{rid}_{len(seen_route_patterns)}",
                display_code=short_name,
                name_en=long_name,
                name_mr=long_name,
                name_hi=long_name,
                stops=ordered_stops,
                bidirectional=False,
                fare_note_en="GTFS route sequence loaded; verify fare locally",
                fare_note_mr="GTFS मार्ग क्रम लोड झाला आहे; अधिकृत भाडे तपासा",
                schedule_note_en="Imported from GTFS static feed",
                schedule_note_mr="GTFS डेटासेटमधून लोड केलेले मार्ग",
                is_verified=is_verified,
                data_source=source,
            )
        )

    return dataset


def load_verified_directory(directory: Path) -> ImportedDataset:
    """Scan a verified data directory for GTFS, CSV, or GeoJSON files."""
    combined = ImportedDataset()
    if not directory.exists() or not directory.is_dir():
        return combined

    gtfs_names = ["stops.txt", "routes.txt", "trips.txt", "stop_times.txt"]
    gtfs_files: Dict[str, str] = {}
    for name in gtfs_names:
        fpath = directory / name
        if fpath.exists():
            gtfs_files[name] = fpath.read_text(encoding="utf-8")
    if gtfs_files:
        gtfs_data = parse_gtfs_files(gtfs_files, is_verified=True)
        combined.stops.extend(gtfs_data.stops)
        combined.routes.extend(gtfs_data.routes)

    stops_csv = directory / "stops.csv"
    if stops_csv.exists():
        combined.stops.extend(parse_stops_csv(stops_csv.read_text(encoding="utf-8"), is_verified=True))

    routes_csv = directory / "routes.csv"
    if routes_csv.exists():
        combined.routes.extend(parse_routes_csv(routes_csv.read_text(encoding="utf-8"), is_verified=True))

    for geojson_file in directory.glob("*.geojson"):
        g_data = parse_geojson(geojson_file.read_text(encoding="utf-8"), is_verified=True)
        combined.stops.extend(g_data.stops)
        combined.routes.extend(g_data.routes)

    return combined


def parse_gtfs_zip(raw_bytes: bytes, is_verified: bool = True) -> ImportedDataset:
    """Extract and parse a GTFS .zip archive from uploaded bytes."""
    gtfs_files: Dict[str, str] = {}
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        for member in zf.namelist():
            basename = Path(member).name
            if basename in {"stops.txt", "routes.txt", "trips.txt", "stop_times.txt"}:
                gtfs_files[basename] = zf.read(member).decode("utf-8", errors="replace")
    return parse_gtfs_files(gtfs_files, is_verified=is_verified)

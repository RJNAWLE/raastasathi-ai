"""Unit tests for multilingual NLU fallback and CSV/GeoJSON/GTFS importers."""

import json

from app.models.schemas import LanguageCode, RoutePreference
from app.services.importers import parse_geojson, parse_gtfs_files, parse_routes_csv, parse_stops_csv
from app.services.nlu_fallback import parse_multilingual_utterance


def test_nlu_extracts_preferences():
    parsed = parse_multilingual_utterance(
        "मला पुणे स्टेशनवरून स्वारगेटला लवकर जायचं आहे",
        preferred_language=LanguageCode.MR,
    )
    assert parsed.intent == "find_route"
    assert parsed.preference == RoutePreference.FASTEST


def test_csv_importers_mark_records_verified():
    stops_csv = "stop_id,name_en,name_mr,lat,lon,aliases\nV1,Verified Stop,सत्यापित स्टॉप,18.52,73.85,vstop\n"
    routes_csv = "route_id,display_code,name_en,name_mr,stops,verified_fare_inr\nVR1,50,Line 50,मार्ग ५०,V1|V2,15\n"

    stops = parse_stops_csv(stops_csv, is_verified=True)
    routes = parse_routes_csv(routes_csv, is_verified=True)
    assert len(stops) == 1
    assert stops[0].is_verified is True
    assert routes[0].verified_fare_inr == 15.0


def test_geojson_importer():
    geojson = json.dumps(
        {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {"type": "Point", "coordinates": [73.85, 18.52]},
                    "properties": {"stop_id": "G1", "name_en": "Geo Stop", "name_mr": "जिओ स्टॉप"},
                },
                {
                    "type": "Feature",
                    "geometry": {"type": "LineString", "coordinates": [[73.85, 18.52], [73.86, 18.50]]},
                    "properties": {"route_id": "GR1", "stop_ids": ["G1", "G2"]},
                },
            ],
        }
    )
    ds = parse_geojson(geojson, is_verified=True)
    assert len(ds.stops) == 1
    assert len(ds.routes) == 1
    assert ds.routes[0].data_source == "VERIFIED_DATASET"


def test_gtfs_importer():
    files = {
        "stops.txt": "stop_id,stop_name,stop_lat,stop_lon\nS1,Stop One,18.52,73.85\nS2,Stop Two,18.51,73.86\n",
        "routes.txt": "route_id,route_short_name,route_long_name\nR1,202,Stop One - Stop Two\n",
        "trips.txt": "route_id,service_id,trip_id\nR1,WK,T1\n",
        "stop_times.txt": "trip_id,arrival_time,departure_time,stop_id,stop_sequence\nT1,08:00:00,08:00:00,S1,1\nT1,08:15:00,08:15:00,S2,2\n",
    }
    ds = parse_gtfs_files(files, is_verified=True)
    assert len(ds.stops) == 2
    assert len(ds.routes) == 1
    assert ds.routes[0].stops == ["S1", "S2"]

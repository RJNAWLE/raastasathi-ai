"""Unit tests for smart bus route discovery and preferences."""

from app.models.schemas import LanguageCode, RoutePreference, RouteSearchRequest
from app.services.importers import ImportedDataset, InternalRoute, InternalStop
from app.services.route_engine import RouteEngine
from app.services.transport_data import TransportDataService


def test_direct_and_connecting_routes_for_pune_station_to_hinjewadi():
    service = TransportDataService()
    service.load_all(db=None)
    engine = RouteEngine(data_service=service)

    res = engine.search_routes(
        RouteSearchRequest(
            origin="Pune Station",
            destination="Hinjewadi Phase 1",
            preference=RoutePreference.SIMPLEST,
            language=LanguageCode.MR,
            max_alternatives=3,
        )
    )
    assert res.found is True
    assert len(res.alternatives) >= 1
    assert res.alternatives[0].transfers == 1  # Connects via Shivajinagar


def test_same_origin_and_destination_handled_gracefully():
    service = TransportDataService()
    service.load_all(db=None)
    engine = RouteEngine(data_service=service)

    res = engine.search_routes(
        RouteSearchRequest(
            origin_stop_id="STOP_SWARGATE",
            destination_stop_id="STOP_SWARGATE",
            language=LanguageCode.EN,
        )
    )
    assert res.found is False
    assert res.alternatives == []


def test_lowest_verified_fare_prioritizes_verified_fares():
    service = TransportDataService()
    service.load_all(db=None)
    verified = ImportedDataset(
        stops=[
            InternalStop("S1", "Stop A", "स्टॉप अ", "", "", "", 18.52, 73.85, is_verified=True, data_source="VERIFIED_DATASET"),
            InternalStop("S2", "Stop B", "स्टॉप ब", "", "", "", 18.50, 73.86, is_verified=True, data_source="VERIFIED_DATASET"),
        ],
        routes=[
            InternalRoute("R_EXP", "101", "Route 101", "मार्ग १०१", "", ["S1", "S2"], verified_fare_inr=25.0, is_verified=True, data_source="VERIFIED_DATASET"),
            InternalRoute("R_CH", "102", "Route 102", "मार्ग १०२", "", ["S1", "S2"], verified_fare_inr=15.0, is_verified=True, data_source="VERIFIED_DATASET"),
        ],
    )
    service.import_verified_dataset(verified, db=None)
    engine = RouteEngine(data_service=service)

    res = engine.search_routes(
        RouteSearchRequest(
            origin_stop_id="S1",
            destination_stop_id="S2",
            preference=RoutePreference.LOWEST_VERIFIED_FARE,
            language=LanguageCode.EN,
        )
    )
    assert res.found is True
    assert res.is_verified_data is True
    assert res.alternatives[0].segments[0].display_code == "102"
    assert res.alternatives[0].verified_fare_inr == 15.0

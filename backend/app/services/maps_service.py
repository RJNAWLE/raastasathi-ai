"""Geospatial and walking calculation helpers for OpenStreetMap / Leaflet."""

import math
from typing import List, Tuple


EARTH_RADIUS_METERS = 6_371_000.0
WALKING_SPEED_MPM = 75.0  # ~4.5 km/h average pedestrian speed


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in meters between two WGS84 coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_METERS * c


def estimate_walk_minutes(distance_meters: float) -> int:
    """Estimate walking duration in minutes with a 1-minute minimum for non-zero walks."""
    if distance_meters <= 15:
        return 0
    return max(1, math.ceil(distance_meters / WALKING_SPEED_MPM))


def compute_bounds(points: List[Tuple[float, float]]) -> List[List[float]]:
    """Return [[min_lat, min_lon], [max_lat, max_lon]] for Leaflet fitBounds."""
    if not points:
        return [[18.45, 73.75], [18.62, 73.93]]
    lats = [p[0] for p in points]
    lons = [p[1] for p in points]
    return [[min(lats), min(lons)], [max(lats), max(lons)]]

# Verified PMPML Transport Datasets

Place official, validated PMPML transport files in this directory to enable verified route discovery.
RaastaSathi AI strictly separates verified datasets placed here from the clearly labelled `sample_pmpml_demo.json` dataset.

## Supported Formats

1. **GTFS Feed** (place `stops.txt`, `routes.txt`, `trips.txt`, and `stop_times.txt` in this folder or upload a `.zip` via `POST /api/data/import`).
   - Optional `fare_attributes.txt` / `fare_rules.txt` if official verified fares are present.
2. **CSV Files**:
   - `stops.csv` with columns: `stop_id,name_en,name_mr,lat,lon,aliases`
   - `routes.csv` with columns: `route_id,display_code,name_en,name_mr,stops,verified_fare_inr` (where `stops` is `|`-separated `stop_id`s)
3. **GeoJSON** (`stops.geojson` / `routes.geojson`):
   - `Point` features for stops (`properties.stop_id`, `properties.name_en`, `properties.name_mr`)
   - `LineString` features for routes (`properties.route_id`, `properties.stop_ids`)

When verified data is present, `TransportDataService` searches verified records first and marks results with `"data_source": "VERIFIED_DATASET"`.

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { RouteAlternativeDTO, StopDTO } from "../types/api";

interface LeafletMapProps {
  userLocation?: { lat: number; lon: number } | null;
  nearbyStops?: StopDTO[];
  originStop?: StopDTO | null;
  destinationStop?: StopDTO | null;
  selectedAlternative?: RouteAlternativeDTO | null;
  heightClass?: string;
}

function createPinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: "raastasathi-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};color:#fff;font-weight:700;font-size:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  userLocation,
  nearbyStops = [],
  originStop,
  destinationStop,
  selectedAlternative,
  heightClass = "h-72 sm:h-96",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [18.5204, 73.8567], // Pune center
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints: L.LatLngTuple[] = [];

    if (userLocation) {
      const pt: L.LatLngTuple = [userLocation.lat, userLocation.lon];
      boundsPoints.push(pt);
      L.marker(pt, { icon: createPinIcon("#2563EB", "U") })
        .bindPopup("तुमचे ठिकाण / Your Location")
        .addTo(layer);
    }

    nearbyStops.forEach((stop) => {
      const pt: L.LatLngTuple = [stop.lat, stop.lon];
      boundsPoints.push(pt);
      L.circleMarker(pt, {
        radius: 6,
        color: "#0F3D73",
        fillColor: "#16A34A",
        fillOpacity: 0.9,
        weight: 2,
      })
        .bindPopup(`<b>${stop.name_mr}</b><br/>${stop.name_en}`)
        .addTo(layer);
    });

    if (selectedAlternative) {
      // Optional walking connection from user location to boarding stop
      if (userLocation) {
        L.polyline(
          [
            [userLocation.lat, userLocation.lon],
            [selectedAlternative.boarding_stop.lat, selectedAlternative.boarding_stop.lon],
          ],
          { color: "#EA580C", weight: 3, dashArray: "6, 8", opacity: 0.9 }
        ).addTo(layer);
      }

      selectedAlternative.segments.forEach((seg) => {
        if (!seg.polyline.length) return;
        const coords = seg.polyline.map(([lat, lon]) => [lat, lon] as L.LatLngTuple);
        coords.forEach((c) => boundsPoints.push(c));

        if (seg.segment_type === "walk") {
          L.polyline(coords, {
            color: "#EA580C",
            weight: 4,
            dashArray: "6, 8",
            opacity: 0.95,
          })
            .bindPopup(`${seg.route_name_mr || "पायी"} (${seg.distance_meters} m)`)
            .addTo(layer);
        } else {
          L.polyline(coords, {
            color: "#0F3D73",
            weight: 5,
            opacity: 0.88,
          })
            .bindPopup(`<b>${seg.display_code || "Bus"}</b><br/>${seg.route_name_mr || ""}`)
            .addTo(layer);

          seg.intermediate_stops.forEach((st) => {
            L.circleMarker([st.lat, st.lon], {
              radius: 5,
              color: "#0F3D73",
              fillColor: "#FFFFFF",
              fillOpacity: 1,
              weight: 2,
            })
              .bindPopup(`${st.name_mr} (${st.name_en})`)
              .addTo(layer);
          });
        }
      });
    }

    const effOrigin = selectedAlternative?.boarding_stop || originStop;
    const effDest = selectedAlternative?.destination_stop || destinationStop;

    if (effOrigin) {
      const pt: L.LatLngTuple = [effOrigin.lat, effOrigin.lon];
      boundsPoints.push(pt);
      L.marker(pt, { icon: createPinIcon("#0F3D73", "A") })
        .bindPopup(`<b>प्रारंभ / Origin:</b> ${effOrigin.name_mr} (${effOrigin.name_en})`)
        .addTo(layer);
    }

    if (effDest) {
      const pt: L.LatLngTuple = [effDest.lat, effDest.lon];
      boundsPoints.push(pt);
      L.marker(pt, { icon: createPinIcon("#15803D", "B") })
        .bindPopup(`<b>गंतव्य / Destination:</b> ${effDest.name_mr} (${effDest.name_en})`)
        .addTo(layer);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36] });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }
  }, [userLocation, nearbyStops, originStop, destinationStop, selectedAlternative]);

  return (
    <div
      ref={containerRef}
      aria-label="Pune Transit OpenStreetMap"
      className={`w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm ${heightClass}`}
    />
  );
};

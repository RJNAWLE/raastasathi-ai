"""Smart multi-criteria bus route discovery engine for Pune PMPML corridors."""

import uuid
from typing import Dict, List, Optional, Tuple

from app.models.schemas import (
    GuidanceStepDTO,
    LanguageCode,
    RouteAlternativeDTO,
    RoutePreference,
    RouteSearchRequest,
    RouteSearchResponse,
    RouteSegmentDTO,
    StopDTO,
)
from app.services.importers import InternalRoute, InternalStop
from app.services.maps_service import compute_bounds, estimate_walk_minutes, haversine_meters
from app.services.transport_data import TransportDataService, transport_data_service


class RouteEngine:
    """Discovers direct and connecting bus journeys without fabricating schedules or fares."""

    def __init__(self, data_service: TransportDataService = transport_data_service) -> None:
        self.data = data_service

    @staticmethod
    def _directed_sequences(route: InternalRoute) -> List[List[str]]:
        sequences = [route.stops]
        if route.bidirectional and len(route.stops) >= 2:
            sequences.append(list(reversed(route.stops)))
        return sequences

    @staticmethod
    def _find_direct_slice(seq: List[str], origin_id: str, dest_id: str) -> Optional[List[str]]:
        if origin_id not in seq or dest_id not in seq:
            return None
        i = seq.index(origin_id)
        j = seq.index(dest_id)
        if i < j:
            return seq[i : j + 1]
        return None

    def _build_bus_segment(
        self,
        route: InternalRoute,
        stop_slice: List[str],
        stops_map: Dict[str, InternalStop],
    ) -> Optional[RouteSegmentDTO]:
        stop_objs = [stops_map[sid] for sid in stop_slice if sid in stops_map]
        if len(stop_objs) < 2:
            return None
        from_stop = self.data.to_stop_dto(stop_objs[0])
        to_stop = self.data.to_stop_dto(stop_objs[-1])
        intermediates = [self.data.to_stop_dto(s) for s in stop_objs[1:-1]]

        dist_m = 0.0
        polyline: List[List[float]] = []
        for idx, st in enumerate(stop_objs):
            polyline.append([st.lat, st.lon])
            if idx > 0:
                prev = stop_objs[idx - 1]
                dist_m += haversine_meters(prev.lat, prev.lon, st.lat, st.lon)

        hop_count = max(1, len(stop_objs) - 1)
        est_minutes = hop_count * route.avg_segment_minutes

        return RouteSegmentDTO(
            segment_type="bus",
            route_id=route.route_id,
            display_code=route.display_code,
            route_name_en=route.name_en,
            route_name_mr=route.name_mr,
            route_name_hi=route.name_hi,
            from_stop=from_stop,
            to_stop=to_stop,
            intermediate_stops=intermediates,
            stop_count=hop_count,
            distance_meters=int(round(dist_m)),
            estimated_minutes=est_minutes,
            is_sample_estimate=not route.is_verified,
            verified_fare_inr=route.verified_fare_inr,
            fare_note=route.fare_note_mr if not route.is_verified else route.fare_note_en,
            schedule_note=route.schedule_note_mr if not route.is_verified else route.schedule_note_en,
            polyline=polyline,
            is_verified=route.is_verified,
            data_source=route.data_source,
        )

    def _build_walk_segment(
        self,
        from_stop: InternalStop,
        to_stop: InternalStop,
        is_verified: bool,
        data_source: str,
    ) -> RouteSegmentDTO:
        dist_m = haversine_meters(from_stop.lat, from_stop.lon, to_stop.lat, to_stop.lon)
        walk_min = estimate_walk_minutes(dist_m)
        return RouteSegmentDTO(
            segment_type="walk",
            route_id=None,
            display_code="WALK",
            route_name_en="Walking transfer",
            route_name_mr="पायी चालत जाणे",
            route_name_hi="पैदल चलें",
            from_stop=self.data.to_stop_dto(from_stop),
            to_stop=self.data.to_stop_dto(to_stop),
            intermediate_stops=[],
            stop_count=0,
            distance_meters=int(round(dist_m)),
            estimated_minutes=walk_min,
            is_sample_estimate=False,
            verified_fare_inr=0.0,
            fare_note="Walking segment (₹0)",
            schedule_note="Walk anytime",
            polyline=[[from_stop.lat, from_stop.lon], [to_stop.lat, to_stop.lon]],
            is_verified=is_verified,
            data_source=data_source,
        )

    def _build_guidance_steps(
        self,
        segments: List[RouteSegmentDTO],
        initial_walk_m: int,
        boarding_stop: StopDTO,
        dest_stop: StopDTO,
        is_verified: bool,
    ) -> List[GuidanceStepDTO]:
        steps: List[GuidanceStepDTO] = []
        step_no = 1

        if initial_walk_m > 30:
            walk_min = estimate_walk_minutes(initial_walk_m)
            steps.append(
                GuidanceStepDTO(
                    step_number=step_no,
                    step_type="walk",
                    instruction_mr=f"तुमच्या जवळच्या {boarding_stop.name_mr} बस स्टॉपवर पायी जा (अंदाजे {initial_walk_m} मीटर / {walk_min} मिनिटे).",
                    instruction_hi=f"अपने नजदीकी {boarding_stop.name_hi or boarding_stop.name_mr} बस स्टॉप तक पैदल जाएं (लगभग {initial_walk_m} मीटर / {walk_min} मिनट).",
                    instruction_en=f"Walk to {boarding_stop.name_en} bus stop (~{initial_walk_m} m / {walk_min} min).",
                    stop_name=boarding_stop.name_mr,
                    lat=boarding_stop.lat,
                    lon=boarding_stop.lon,
                )
            )
            step_no += 1
        else:
            steps.append(
                GuidanceStepDTO(
                    step_number=step_no,
                    step_type="walk",
                    instruction_mr=f"{boarding_stop.name_mr} बस स्टॉपवर जा.",
                    instruction_hi=f"{boarding_stop.name_hi or boarding_stop.name_mr} बस स्टॉप पर पहुंचें.",
                    instruction_en=f"Proceed to {boarding_stop.name_en} bus stop.",
                    stop_name=boarding_stop.name_mr,
                    lat=boarding_stop.lat,
                    lon=boarding_stop.lon,
                )
            )
            step_no += 1

        bus_segments = [s for s in segments if s.segment_type == "bus"]
        for idx, seg in enumerate(segments):
            if seg.segment_type == "walk":
                steps.append(
                    GuidanceStepDTO(
                        step_number=step_no,
                        step_type="transfer",
                        instruction_mr=f"{seg.from_stop.name_mr} पासून {seg.to_stop.name_mr} स्टॉपवर पायी बदल करा ({seg.distance_meters} मी).",
                        instruction_hi=f"{seg.from_stop.name_hi or seg.from_stop.name_mr} से {seg.to_stop.name_hi or seg.to_stop.name_mr} स्टॉप तक पैदल बदलें ({seg.distance_meters} मी).",
                        instruction_en=f"Walk {seg.distance_meters} m to transfer from {seg.from_stop.name_en} to {seg.to_stop.name_en}.",
                        stop_name=seg.to_stop.name_mr,
                        lat=seg.to_stop.lat,
                        lon=seg.to_stop.lon,
                    )
                )
                step_no += 1
                continue

            prefix_mr = "उपलब्ध मार्गानुसार" if not is_verified else "सत्यापित मार्ग"
            prefix_hi = "उपलब्ध मार्ग" if not is_verified else "सत्यापित मार्ग"
            prefix_en = "available corridor" if not is_verified else "verified route"

            steps.append(
                GuidanceStepDTO(
                    step_number=step_no,
                    step_type="board",
                    instruction_mr=(
                        f"{seg.from_stop.name_mr} येथून {prefix_mr} ({seg.display_code}) ने "
                        f"{seg.to_stop.name_mr} कडे प्रवास सुरू करा."
                    ),
                    instruction_hi=(
                        f"{seg.from_stop.name_hi or seg.from_stop.name_mr} से {prefix_hi} ({seg.display_code}) से "
                        f"{seg.to_stop.name_hi or seg.to_stop.name_mr} की ओर यात्रा करें."
                    ),
                    instruction_en=(
                        f"Board {prefix_en} ({seg.display_code}) from {seg.from_stop.name_en} "
                        f"towards {seg.to_stop.name_en}."
                    ),
                    stop_name=seg.from_stop.name_mr,
                    lat=seg.from_stop.lat,
                    lon=seg.from_stop.lon,
                )
            )
            step_no += 1

            is_last_bus = seg == bus_segments[-1]
            if not is_last_bus:
                steps.append(
                    GuidanceStepDTO(
                        step_number=step_no,
                        step_type="transfer",
                        instruction_mr=f"{seg.to_stop.name_mr} स्टॉपवर उतरा आणि पुढील बस बदला ({seg.stop_count} थांब्यांनंतर).",
                        instruction_hi=f"{seg.to_stop.name_hi or seg.to_stop.name_mr} पर उतरें और अगली बस बदलें ({seg.stop_count} स्टॉप बाद).",
                        instruction_en=f"Alight at {seg.to_stop.name_en} after {seg.stop_count} stops to transfer.",
                        stop_name=seg.to_stop.name_mr,
                        lat=seg.to_stop.lat,
                        lon=seg.to_stop.lon,
                    )
                )
                step_no += 1

        steps.append(
            GuidanceStepDTO(
                step_number=step_no,
                step_type="alight",
                instruction_mr=f"{dest_stop.name_mr} स्टॉपवर उतरा. तुमचा प्रवास पूर्ण झाला आहे!",
                instruction_hi=f"{dest_stop.name_hi or dest_stop.name_mr} स्टॉप पर उतरें. आपकी यात्रा पूरी हुई!",
                instruction_en=f"Alight at {dest_stop.name_en}. You have reached your destination!",
                stop_name=dest_stop.name_mr,
                lat=dest_stop.lat,
                lon=dest_stop.lon,
            )
        )
        return steps

    def _assemble_alternative(
        self,
        segments: List[RouteSegmentDTO],
        origin_stop: InternalStop,
        dest_stop: InternalStop,
        initial_walk_m: int,
        is_verified: bool,
        data_source: str,
    ) -> RouteAlternativeDTO:
        bus_segments = [s for s in segments if s.segment_type == "bus"]
        transfers = max(0, len(bus_segments) - 1)
        total_stops = sum(s.stop_count for s in bus_segments)
        walk_meters = initial_walk_m + sum(s.distance_meters for s in segments if s.segment_type == "walk")
        est_minutes = estimate_walk_minutes(initial_walk_m) + sum(s.estimated_minutes or 0 for s in segments)

        fares = [s.verified_fare_inr for s in bus_segments if s.verified_fare_inr is not None]
        if len(fares) == len(bus_segments) and bus_segments:
            total_fare: Optional[float] = round(sum(fares), 2)
            fare_status = "verified"
            fare_msg = f"Verified total fare: ₹{total_fare:.0f}"
        else:
            total_fare = None
            fare_status = "unavailable"
            fare_msg = (
                "अधिकृत तिकीट दर उपलब्ध नाही (नमुना डेटा)"
                if not is_verified
                else "Verified fare unavailable for one or more segments"
            )

        codes = " → ".join(s.display_code or "" for s in bus_segments)
        if transfers == 0:
            title_mr = f"थेट मार्ग ({codes})"
            title_hi = f"सीधा मार्ग ({codes})"
            title_en = f"Direct Route ({codes})"
        else:
            title_mr = f"{transfers} बदलासह मार्ग ({codes})"
            title_hi = f"{transfers} बदलाव के साथ मार्ग ({codes})"
            title_en = f"{transfers}-Transfer Route ({codes})"

        boarding_dto = self.data.to_stop_dto(origin_stop)
        dest_dto = self.data.to_stop_dto(dest_stop)
        points: List[Tuple[float, float]] = []
        for seg in segments:
            for pt in seg.polyline:
                points.append((pt[0], pt[1]))

        guidance = self._build_guidance_steps(
            segments=segments,
            initial_walk_m=initial_walk_m,
            boarding_stop=boarding_dto,
            dest_stop=dest_dto,
            is_verified=is_verified,
        )

        return RouteAlternativeDTO(
            journey_id=str(uuid.uuid4())[:8],
            title_mr=title_mr,
            title_hi=title_hi,
            title_en=title_en,
            transfers=transfers,
            total_stops=total_stops,
            walking_meters=walk_meters,
            estimated_total_minutes=est_minutes,
            is_sample_estimate=not is_verified,
            verified_fare_inr=total_fare,
            fare_status=fare_status,
            fare_message=fare_msg,
            schedule_status="verified" if is_verified else "unavailable",
            realtime_status="unavailable",
            is_verified=is_verified,
            data_source=data_source,
            boarding_stop=boarding_dto,
            destination_stop=dest_dto,
            segments=segments,
            guidance_steps=guidance,
            map_bounds=compute_bounds(points),
        )

    def search_routes(self, req: RouteSearchRequest) -> RouteSearchResponse:
        """Find up to `max_alternatives` direct and connecting routes between origin and destination."""
        stops_map, routes_map, is_verified, data_source = self.data.get_active_catalog()
        disclaimer = (
            "Verified dataset loaded; live real-time arrivals unavailable."
            if is_verified
            else self.data.sample_disclaimer_mr
        )

        origin_stop: Optional[InternalStop] = None
        dest_stop: Optional[InternalStop] = None
        initial_walk_m = 0

        if req.origin_stop_id and req.origin_stop_id in stops_map:
            origin_stop = stops_map[req.origin_stop_id]
        elif req.origin:
            origin_stop, _ = self.data.resolve_stop_query(req.origin)
        elif req.user_lat is not None and req.user_lon is not None:
            nearby = self.data.get_nearby_stops(req.user_lat, req.user_lon, limit=1)
            if nearby:
                origin_stop = stops_map.get(nearby[0].stop_id)
                initial_walk_m = int(round(nearby[0].distance_meters or 0))

        if req.destination_stop_id and req.destination_stop_id in stops_map:
            dest_stop = stops_map[req.destination_stop_id]
        elif req.destination:
            dest_stop, _ = self.data.resolve_stop_query(req.destination)

        if not origin_stop or not dest_stop:
            msg = {
                LanguageCode.MR: "प्रारंभिक किंवा गंतव्य बस स्टॉप सापडला नाही. कृपया जवळचे प्रमुख स्टॉप निवडा.",
                LanguageCode.HI: "शुरुआती या गंतव्य बस स्टॉप नहीं मिला। कृपया नजदीकी प्रमुख स्टॉप चुनें।",
                LanguageCode.EN: "Could not match origin or destination bus stop. Please select a valid Pune stop.",
            }[req.language]
            return RouteSearchResponse(
                found=False,
                origin_stop=self.data.to_stop_dto(origin_stop) if origin_stop else None,
                destination_stop=self.data.to_stop_dto(dest_stop) if dest_stop else None,
                alternatives=[],
                preference_applied=req.preference,
                data_source=data_source,
                is_verified_data=is_verified,
                disclaimer=disclaimer,
                message=msg,
            )

        if origin_stop.stop_id == dest_stop.stop_id:
            msg = {
                LanguageCode.MR: "प्रारंभ आणि गंतव्य स्थान एकच आहे. तुम्ही आधीच योग्य स्टॉपवर आहात!",
                LanguageCode.HI: "शुरुआत और गंतव्य एक ही हैं। आप पहले से ही सही स्टॉप पर हैं!",
                LanguageCode.EN: "Origin and destination are the same stop.",
            }[req.language]
            return RouteSearchResponse(
                found=False,
                origin_stop=self.data.to_stop_dto(origin_stop),
                destination_stop=self.data.to_stop_dto(dest_stop),
                alternatives=[],
                preference_applied=req.preference,
                data_source=data_source,
                is_verified_data=is_verified,
                disclaimer=disclaimer,
                message=msg,
            )

        if req.user_lat is not None and req.user_lon is not None and initial_walk_m == 0:
            dist = haversine_meters(req.user_lat, req.user_lon, origin_stop.lat, origin_stop.lon)
            if dist <= 3000:
                initial_walk_m = int(round(dist))

        alternatives: List[RouteAlternativeDTO] = []
        seen_signatures = set()

        # 1) Direct routes (0 transfers)
        for route in routes_map.values():
            for seq in self._directed_sequences(route):
                slice_ids = self._find_direct_slice(seq, origin_stop.stop_id, dest_stop.stop_id)
                if slice_ids:
                    sig = ((route.route_id, tuple(slice_ids)),)
                    if sig not in seen_signatures:
                        seen_signatures.add(sig)
                        seg = self._build_bus_segment(route, slice_ids, stops_map)
                        if seg:
                            alternatives.append(
                                self._assemble_alternative(
                                    [seg], origin_stop, dest_stop, initial_walk_m, is_verified, data_source
                                )
                            )

        # 2) One-transfer connecting routes via shared interchange stop
        # Collect candidate first legs from origin and second legs to destination
        first_legs: List[Tuple[InternalRoute, List[str], str]] = []
        second_legs: List[Tuple[InternalRoute, List[str], str]] = []

        for route in routes_map.values():
            for seq in self._directed_sequences(route):
                if origin_stop.stop_id in seq:
                    idx = seq.index(origin_stop.stop_id)
                    for end_idx in range(idx + 1, len(seq)):
                        mid_id = seq[end_idx]
                        if mid_id != dest_stop.stop_id:
                            first_legs.append((route, seq[idx : end_idx + 1], mid_id))
                if dest_stop.stop_id in seq:
                    d_idx = seq.index(dest_stop.stop_id)
                    for start_idx in range(0, d_idx):
                        mid_id = seq[start_idx]
                        if mid_id != origin_stop.stop_id:
                            second_legs.append((route, seq[start_idx : d_idx + 1], mid_id))

        for r1, slice1, mid1 in first_legs:
            for r2, slice2, mid2 in second_legs:
                if r1.route_id == r2.route_id:
                    continue
                if mid1 == mid2:
                    sig = ((r1.route_id, tuple(slice1)), (r2.route_id, tuple(slice2)))
                    if sig in seen_signatures:
                        continue
                    seen_signatures.add(sig)
                    seg1 = self._build_bus_segment(r1, slice1, stops_map)
                    seg2 = self._build_bus_segment(r2, slice2, stops_map)
                    if seg1 and seg2:
                        alternatives.append(
                            self._assemble_alternative(
                                [seg1, seg2], origin_stop, dest_stop, initial_walk_m, is_verified, data_source
                            )
                        )
                elif mid1 in stops_map and mid2 in stops_map:
                    walk_dist = haversine_meters(
                        stops_map[mid1].lat, stops_map[mid1].lon, stops_map[mid2].lat, stops_map[mid2].lon
                    )
                    if walk_dist <= 350.0:
                        sig = ((r1.route_id, tuple(slice1)), ("WALK", mid1, mid2), (r2.route_id, tuple(slice2)))
                        if sig in seen_signatures:
                            continue
                        seen_signatures.add(sig)
                        seg1 = self._build_bus_segment(r1, slice1, stops_map)
                        w_seg = self._build_walk_segment(stops_map[mid1], stops_map[mid2], is_verified, data_source)
                        seg2 = self._build_bus_segment(r2, slice2, stops_map)
                        if seg1 and seg2:
                            alternatives.append(
                                self._assemble_alternative(
                                    [seg1, w_seg, seg2], origin_stop, dest_stop, initial_walk_m, is_verified, data_source
                                )
                            )

        # Sort according to user preference
        def sort_key(alt: RouteAlternativeDTO):
            if req.preference == RoutePreference.FASTEST:
                return (alt.estimated_total_minutes or 9999, alt.transfers, alt.total_stops)
            if req.preference == RoutePreference.SHORTER_WALK:
                return (alt.walking_meters, alt.transfers, alt.estimated_total_minutes or 9999)
            if req.preference == RoutePreference.LOWEST_VERIFIED_FARE:
                has_fare = 0 if alt.verified_fare_inr is not None else 1
                fare_val = alt.verified_fare_inr if alt.verified_fare_inr is not None else 99999.0
                return (has_fare, fare_val, alt.transfers, alt.total_stops)
            # Default: SIMPLEST
            return (alt.transfers, alt.total_stops, alt.walking_meters)

        alternatives.sort(key=sort_key)
        top_alternatives = alternatives[: req.max_alternatives]

        if not top_alternatives:
            msg = {
                LanguageCode.MR: f"{origin_stop.name_mr} ते {dest_stop.name_mr} दरम्यान उपलब्ध डेटासेटमध्ये थेट किंवा १-बदलाचा बस मार्ग सापडला नाही.",
                LanguageCode.HI: f"{origin_stop.name_hi or origin_stop.name_mr} से {dest_stop.name_hi or dest_stop.name_mr} के बीच उपलब्ध डेटासेट में मार्ग नहीं मिला।",
                LanguageCode.EN: f"No direct or 1-transfer bus route found between {origin_stop.name_en} and {dest_stop.name_en} in the available dataset.",
            }[req.language]
        else:
            msg = {
                LanguageCode.MR: f"{origin_stop.name_mr} ते {dest_stop.name_mr} साठी {len(top_alternatives)} पर्यायी मार्ग उपलब्ध आहेत.",
                LanguageCode.HI: f"{origin_stop.name_hi or origin_stop.name_mr} से {dest_stop.name_hi or dest_stop.name_mr} के लिए {len(top_alternatives)} विकल्प उपलब्ध हैं।",
                LanguageCode.EN: f"Found {len(top_alternatives)} route option(s) from {origin_stop.name_en} to {dest_stop.name_en}.",
            }[req.language]

        return RouteSearchResponse(
            found=bool(top_alternatives),
            origin_stop=self.data.to_stop_dto(origin_stop, initial_walk_m if initial_walk_m else None),
            destination_stop=self.data.to_stop_dto(dest_stop),
            alternatives=top_alternatives,
            preference_applied=req.preference,
            data_source=data_source,
            is_verified_data=is_verified,
            disclaimer=disclaimer,
            message=msg,
        )


route_engine = RouteEngine()

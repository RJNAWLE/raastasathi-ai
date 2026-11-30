"""Google Gemini API conversation & NLU service with safe deterministic fallback."""

import json
import logging
from typing import Any, Dict, Optional

import httpx

from app.config import get_settings
from app.models.schemas import (
    AIInterpretRequest,
    AIInterpretResponse,
    LanguageCode,
    RoutePreference,
)
from app.services.nlu_fallback import parse_multilingual_utterance
from app.services.transport_data import TransportDataService, transport_data_service

logger = logging.getLogger(__name__)


def _localized_reply(
    lang: LanguageCode,
    mr: str,
    hi: str,
    en: str,
) -> str:
    if lang == LanguageCode.MR:
        return mr
    if lang == LanguageCode.HI:
        return hi
    return en


class AIService:
    """Coordinates Gemini natural language understanding with strict grounding in known stops."""

    def __init__(self, data_service: TransportDataService = transport_data_service) -> None:
        self.data = data_service

    async def _call_gemini(self, req: AIInterpretRequest) -> Optional[Dict[str, Any]]:
        settings = get_settings()
        if not settings.gemini_api_key.strip():
            return None

        stops_map, _, _, _ = self.data.get_active_catalog()
        stop_summary = [
            f"{s.stop_id}: {s.name_en} / {s.name_mr}" for s in list(stops_map.values())[:40]
        ]

        system_instruction = (
            "You are RaastaSathi AI, a Pune PMPML bus assistant. "
            "Understand Marathi (Devanagari and Romanized), Hindi, and English. "
            "Extract user intent, origin stop name, destination stop name, and route preference "
            "(simplest, fastest, lowest_verified_fare, shorter_walk). "
            "Never invent bus numbers, fares, schedules, or live arrival times. "
            "When origin and destination are identified, tell the user you are checking available bus routes in RaastaSathi AI. "
            f"Respond in language {req.language.value}. "
            "Return ONLY valid JSON with keys: "
            "intent (find_route|nearby_stops|clarify_origin|clarify_destination|greeting|help), "
            "origin_text (string or null), destination_text (string or null), "
            "preference (simplest|fastest|lowest_verified_fare|shorter_walk), "
            "assistant_reply (string)."
        )

        prompt = (
            f"Known Pune Stops:\n" + "\n".join(stop_summary) + "\n\n"
            f"Current known origin: {req.current_origin}\n"
            f"Current known destination: {req.current_destination}\n"
            f"User message: {req.text}"
        )

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_model}:generateContent"
        )
        payload = {
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.1,
                "responseMimeType": "application/json",
            },
        }

        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(
                    url,
                    headers={"x-goog-api-key": settings.gemini_api_key.strip()},
                    json=payload,
                )
                resp.raise_for_status()
                body = resp.json()
                text_out = body["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text_out)
        except Exception as exc:
            logger.warning("Gemini API call failed; falling back to deterministic NLU: %s", exc)
            return None

    async def interpret(self, req: AIInterpretRequest) -> AIInterpretResponse:
        """Interpret a commuter message and resolve stops against the active transport dataset."""
        gemini_result = await self._call_gemini(req)
        ai_mode = "gemini" if gemini_result else "deterministic_fallback"

        if gemini_result:
            intent = gemini_result.get("intent", "find_route")
            orig_text = gemini_result.get("origin_text") or req.current_origin
            dest_text = gemini_result.get("destination_text") or req.current_destination
            raw_pref = gemini_result.get("preference", "simplest")
            try:
                preference = RoutePreference(raw_pref)
            except ValueError:
                preference = RoutePreference.SIMPLEST
            gemini_reply = gemini_result.get("assistant_reply")
            detected_lang = req.language.value
        else:
            parsed = parse_multilingual_utterance(
                req.text,
                preferred_language=req.language,
                current_origin=req.current_origin,
                current_destination=req.current_destination,
            )
            intent = parsed.intent
            orig_text = parsed.origin_text
            dest_text = parsed.destination_text
            preference = parsed.preference
            gemini_reply = None
            detected_lang = parsed.detected_language

        warnings = []
        if not get_settings().gemini_api_key.strip():
            warnings.append("GEMINI_API_KEY not configured; using built-in multilingual NLU.")

        # Handle greeting or nearby stops directly
        if intent == "greeting":
            reply = gemini_reply or _localized_reply(
                req.language,
                "नमस्कार! मी रास्तासाथी एआय. तुम्हाला पुण्यात कुठून कुठे जायचं आहे?",
                "नमस्ते! मैं रास्तासाथी एआई हूँ। आपको पुणे में कहाँ से कहाँ जाना है?",
                "Namaskar! I am RaastaSathi AI. Where in Pune would you like to travel today?",
            )
            return AIInterpretResponse(
                intent="greeting",
                preference=preference,
                assistant_reply=reply,
                detected_language=detected_lang,
                ai_mode=ai_mode,
                warnings=warnings,
            )

        if intent == "nearby_stops":
            reply = gemini_reply or _localized_reply(
                req.language,
                "नक्की! मी तुमच्या जवळचे बस स्टॉप शोधत आहे.",
                "ज़रूर! मैं आपके नजदीकी बस स्टॉप खोज रहा हूँ।",
                "Sure! Finding nearby Pune bus stops for you.",
            )
            return AIInterpretResponse(
                intent="nearby_stops",
                preference=preference,
                assistant_reply=reply,
                detected_language=detected_lang,
                ai_mode=ai_mode,
                warnings=warnings,
            )

        origin_stop, origin_cands = (
            self.data.resolve_stop_query(orig_text) if orig_text else (None, [])
        )
        dest_stop, dest_cands = (
            self.data.resolve_stop_query(dest_text) if dest_text else (None, [])
        )

        # If origin missing but GPS coordinates exist, suggest nearest stop as fallback candidate
        if not origin_stop and not orig_text and req.user_lat is not None and req.user_lon is not None:
            nearby = self.data.get_nearby_stops(req.user_lat, req.user_lon, limit=1)
            if nearby:
                origin_stop = self.data.get_active_catalog()[0].get(nearby[0].stop_id)
                orig_text = origin_stop.name_mr if origin_stop else None

        # Ambiguity checks
        if (orig_text and not origin_stop and origin_cands) or (dest_text and not dest_stop and dest_cands):
            reply = _localized_reply(
                req.language,
                "मला एकापेक्षा जास्त मिळतेजुळते स्टॉप दिसत आहेत. कृपया खालील यादीतून अचूक बस स्टॉप निवडा.",
                "मुझे एक से अधिक मिलते-जुलते स्टॉप मिले हैं। कृपया नीचे दिए गए विकल्पों में से सही स्टॉप चुनें।",
                "I found multiple close stop matches. Please select the exact stop below.",
            )
            return AIInterpretResponse(
                intent="clarify_ambiguous_stop",
                origin_text=orig_text,
                destination_text=dest_text,
                origin_stop=self.data.to_stop_dto(origin_stop) if origin_stop else None,
                destination_stop=self.data.to_stop_dto(dest_stop) if dest_stop else None,
                ambiguous_origin_candidates=[] if origin_stop else origin_cands,
                ambiguous_destination_candidates=[] if dest_stop else dest_cands,
                preference=preference,
                needs_followup=True,
                followup_field="origin" if not origin_stop else "destination",
                assistant_reply=reply,
                detected_language=detected_lang,
                ai_mode=ai_mode,
                warnings=warnings,
            )

        if not origin_stop and not dest_stop:
            reply = _localized_reply(
                req.language,
                "कृपया तुम्ही कुठून निघणार आहात आणि कुठे जायचं आहे ते सांगा (उदा. पुणे स्टेशनवरून स्वारगेटला).",
                "कृपया बताएं कि आप कहाँ से कहाँ जाना चाहते हैं (जैसे पुणे स्टेशन से स्वारगेट)।",
                "Please share both your origin and destination stops (e.g., Pune Station to Swargate).",
            )
            return AIInterpretResponse(
                intent="clarify_destination",
                origin_text=orig_text,
                destination_text=dest_text,
                preference=preference,
                needs_followup=True,
                followup_field="both",
                assistant_reply=reply,
                detected_language=detected_lang,
                ai_mode=ai_mode,
                warnings=warnings,
            )

        if not origin_stop:
            dest_label = dest_stop.name_mr if req.language == LanguageCode.MR else dest_stop.name_en
            reply = _localized_reply(
                req.language,
                f"तुम्हाला {dest_label} ला जायचं आहे. कृपया तुम्ही कुठून प्रवास सुरू करणार आहात ते सांगा.",
                f"आपको {dest_stop.name_hi or dest_stop.name_mr} जाना है। कृपया बताएं आप कहाँ से शुरू कर रहे हैं?",
                f"Got it, destination is {dest_stop.name_en}. Where will you start your journey from?",
            )
            return AIInterpretResponse(
                intent="clarify_origin",
                origin_text=orig_text,
                destination_text=dest_text,
                destination_stop=self.data.to_stop_dto(dest_stop),
                preference=preference,
                needs_followup=True,
                followup_field="origin",
                assistant_reply=reply,
                detected_language=detected_lang,
                ai_mode=ai_mode,
                warnings=warnings,
            )

        if not dest_stop:
            orig_label = origin_stop.name_mr if req.language == LanguageCode.MR else origin_stop.name_en
            reply = _localized_reply(
                req.language,
                f"तुमचे सुरुवातीचे ठिकाण {orig_label} आहे. कृपया तुम्हाला कुठे जायचं आहे ते सांगा.",
                f"आपका शुरुआती स्टॉप {origin_stop.name_hi or origin_stop.name_mr} है। कृपया अपना गंतव्य बताएं।",
                f"Starting from {origin_stop.name_en}. Where would you like to go?",
            )
            return AIInterpretResponse(
                intent="clarify_destination",
                origin_text=orig_text,
                destination_text=dest_text,
                origin_stop=self.data.to_stop_dto(origin_stop),
                preference=preference,
                needs_followup=True,
                followup_field="destination",
                assistant_reply=reply,
                detected_language=detected_lang,
                ai_mode=ai_mode,
                warnings=warnings,
            )

        reply = gemini_reply or _localized_reply(
            req.language,
            f"नक्की! {origin_stop.name_mr} वरून {dest_stop.name_mr} कडे उपलब्ध बस मार्ग तपासत आहे.",
            f"ज़रूर! {origin_stop.name_hi or origin_stop.name_mr} से {dest_stop.name_hi or dest_stop.name_mr} के उपलब्ध बस मार्ग देख रहा हूँ।",
            f"Sure! Checking available bus routes from {origin_stop.name_en} to {dest_stop.name_en}.",
        )
        return AIInterpretResponse(
            intent="find_route",
            origin_text=origin_stop.name_mr,
            destination_text=dest_stop.name_mr,
            origin_stop=self.data.to_stop_dto(origin_stop),
            destination_stop=self.data.to_stop_dto(dest_stop),
            preference=preference,
            needs_followup=False,
            followup_field=None,
            assistant_reply=reply,
            detected_language=detected_lang,
            ai_mode=ai_mode,
            warnings=warnings,
        )


ai_service = AIService()

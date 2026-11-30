"""Deterministic multilingual NLU fallback for Marathi (Devanagari & Romanized), Hindi, and English."""

import re
from dataclasses import dataclass
from typing import Optional

from app.models.schemas import LanguageCode, RoutePreference


@dataclass
class ParsedUtterance:
    intent: str
    origin_text: Optional[str] = None
    destination_text: Optional[str] = None
    preference: RoutePreference = RoutePreference.SIMPLEST
    detected_language: str = "mr-IN"


def detect_script_language(text: str, preferred: LanguageCode) -> str:
    lowered = text.lower()
    if any("\u0900" <= ch <= "\u097f" for ch in text):
        if any(w in text for w in ("जाना है", "कैसे जाऊं", "नजदीकी", "मेरा", "से ", "तक ")):
            return "hi-IN"
        return "mr-IN"
    if any(w in lowered for w in ("mala", "varun", "pasun", "jaycha", "aahe", "kuthun", "kuthe", "javalcha")):
        return "mr-IN"
    if any(w in lowered for w in ("mujhe", "jana hai", "kaise jau", "kahan")):
        return "hi-IN"
    return preferred.value


def detect_preference(text: str) -> RoutePreference:
    t = text.lower()
    if any(k in t for k in ("लवकर", "जलद", "fast", "quick", "earliest", "jaldi", "lavkar")):
        return RoutePreference.FASTEST
    if any(k in t for k in ("कमी चाल", "चालायचं नाही", "less walk", "short walk", "kami chal")):
        return RoutePreference.SHORTER_WALK
    if any(k in t for k in ("स्वस्त", "किमान", "भाडे", "fare", "cheap", "lowest", "sasta")):
        return RoutePreference.LOWEST_VERIFIED_FARE
    return RoutePreference.SIMPLEST


def parse_multilingual_utterance(
    text: str,
    preferred_language: LanguageCode = LanguageCode.MR,
    current_origin: Optional[str] = None,
    current_destination: Optional[str] = None,
) -> ParsedUtterance:
    """Extract intent, origin, destination, and preference deterministically."""
    raw = (text or "").strip()
    lowered = raw.lower()
    lang = detect_script_language(raw, preferred_language)
    pref = detect_preference(raw)

    # Greetings / Help
    if re.fullmatch(r"(hi|hello|namaskar|namaste|नमस्कार|हॅलो|हेलो)[!.\s]*", lowered):
        return ParsedUtterance(intent="greeting", preference=pref, detected_language=lang)

    if any(k in lowered for k in ("nearby", "nearest stop", "जवळचा बस स्टॉप", "जवळचे स्टॉप", "javalcha stop", "नजदीकी बस स्टॉप")):
        return ParsedUtterance(intent="nearby_stops", preference=pref, detected_language=lang)

    cleaned = re.sub(r"[?!।\"']+", " ", raw).strip()

    # 1) Marathi Devanagari: "<origin> वरून/पासून/मधून <dest> ला/कडे जायचं आहे"
    mr_from_to = re.search(
        r"(?:मला\s+)?(?P<orig>.+?)(?:वरून|वरुन|पासून|पासुन|मधून|मधुन)\s+(?P<dest>.+?)(?:ला|कडे|पर्यंत)?(?:\s+(?:जायचं|जायचे|जावे|जाऊ|बस|कसं|कसे|आहे).*)?$",
        cleaned,
    )
    if mr_from_to:
        orig = mr_from_to.group("orig").strip()
        dest = mr_from_to.group("dest").strip()
        orig = re.sub(r"^(?:मला|आम्हाला|मी)\s+", "", orig).strip()
        dest = re.sub(r"(?:ला|कडे|पर्यंत)$", "", dest).strip()
        if orig and dest:
            return ParsedUtterance("find_route", orig, dest, pref, lang)

    # 2) Romanized Marathi: "<orig> varun/pasun <dest> la/kade"
    rom_from_to = re.search(
        r"(?:mala\s+)?(?P<orig>.+?)\s+(?:varun|warun|pasun|madhun)\s+(?P<dest>.+?)(?:\s+(?:la|kade|paryant))?(?:\s+(?:jaycha|jayche|jaaycha|bus|aahe|ahe).*)?$",
        cleaned,
        flags=re.IGNORECASE,
    )
    if rom_from_to:
        orig = re.sub(r"^(?:mala|mi)\s+", "", rom_from_to.group("orig").strip(), flags=re.IGNORECASE).strip()
        dest = re.sub(r"\s+(?:la|kade|paryant)$", "", rom_from_to.group("dest").strip(), flags=re.IGNORECASE).strip()
        if orig and dest:
            return ParsedUtterance("find_route", orig, dest, pref, lang)

    # 3) Hindi: "<orig> से <dest> (तक) जाना है"
    hi_from_to = re.search(
        r"(?:मुझे\s+)?(?P<orig>.+?)\s+से\s+(?P<dest>.+?)(?:\s+(?:तक|जाना|जाने|के लिए|बस|है).*)?$",
        cleaned,
    )
    if hi_from_to:
        orig = re.sub(r"^(?:मुझे|मैं)\s+", "", hi_from_to.group("orig").strip()).strip()
        dest = hi_from_to.group("dest").strip()
        if orig and dest:
            return ParsedUtterance("find_route", orig, dest, pref, lang)

    # 4) English / generic "from X to Y" or "X to Y" or "X ते Y"
    en_from_to = re.search(
        r"(?:from\s+|take me from\s+|bus from\s+|route from\s+)?(?P<orig>[a-zA-Z0-9\u0900-\u097F.\-\s]+?)\s+(?:to|ते|->|—|-)\s+(?P<dest>[a-zA-Z0-9\u0900-\u097F.\-\s]+?)(?:\s+(?:by bus|bus|please|fast|fastest|direct).*)?$",
        cleaned,
        flags=re.IGNORECASE,
    )
    if en_from_to:
        orig = re.sub(r"^(?:i want to go from|go from|from|bus from|route from)\s+", "", en_from_to.group("orig").strip(), flags=re.IGNORECASE).strip()
        dest = en_from_to.group("dest").strip()
        if orig and dest:
            return ParsedUtterance("find_route", orig, dest, pref, lang)

    # 5) Destination-only queries ("मला स्वारगेटला जायचं आहे" / "want to go to swargate")
    dest_only_mr = re.search(
        r"(?:मला\s+)?(?P<dest>.+?)(?:ला|कडे)\s+(?:जायचं|जायचे|जाऊ|बस|आहे)",
        cleaned,
    )
    if dest_only_mr:
        dest = re.sub(r"^(?:मला|मी)\s+", "", dest_only_mr.group("dest").strip()).strip()
        if current_origin:
            return ParsedUtterance("find_route", current_origin, dest, pref, lang)
        return ParsedUtterance("clarify_origin", None, dest, pref, lang)

    dest_only_en = re.search(
        r"(?:go to|going to|reach|travel to|jaycha aahe|jana hai)\s+(?P<dest>.+)$",
        cleaned,
        flags=re.IGNORECASE,
    )
    if dest_only_en:
        dest = dest_only_en.group("dest").strip()
        if current_origin:
            return ParsedUtterance("find_route", current_origin, dest, pref, lang)
        return ParsedUtterance("clarify_origin", None, dest, pref, lang)

    # 6) Follow-up single place name when previous turn asked for missing origin/destination
    if current_destination and not current_origin and len(cleaned.split()) <= 4:
        return ParsedUtterance("find_route", cleaned, current_destination, pref, lang)
    if current_origin and not current_destination and len(cleaned.split()) <= 4:
        return ParsedUtterance("find_route", current_origin, cleaned, pref, lang)

    # Single stop mention -> treat as destination and ask for origin
    if 1 <= len(cleaned.split()) <= 4:
        return ParsedUtterance("clarify_origin", None, cleaned, pref, lang)

    return ParsedUtterance("clarify_destination", current_origin, current_destination, pref, lang)

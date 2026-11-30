"""Server-side voice audio transcription service (optional Gemini multimodal backup)."""

import base64
import logging

import httpx

from app.config import get_settings
from app.models.schemas import LanguageCode, VoiceTranscribeResponse

logger = logging.getLogger(__name__)


async def transcribe_audio_bytes(
    audio_bytes: bytes,
    mime_type: str,
    language: LanguageCode = LanguageCode.MR,
) -> VoiceTranscribeResponse:
    """Transcribe uploaded audio using Gemini API when configured."""
    settings = get_settings()
    if not settings.gemini_api_key.strip():
        return VoiceTranscribeResponse(
            transcript="",
            language=language.value,
            provider="unavailable",
            confidence_note=(
                "Server audio transcription requires GEMINI_API_KEY. "
                "Use Wispr Flow dictation or browser Speech Recognition in the UI."
            ),
        )

    encoded = base64.b64encode(audio_bytes).decode("ascii")
    lang_hint = {
        LanguageCode.MR: "Marathi (mr-IN), Hindi, or English",
        LanguageCode.HI: "Hindi (hi-IN), Marathi, or English",
        LanguageCode.EN: "English (en-IN), Marathi, or Hindi",
    }[language]

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            f"Transcribe this Pune bus commuter voice clip accurately in {lang_hint}. "
                            "Return ONLY the exact spoken transcript text with no commentary."
                        )
                    },
                    {"inlineData": {"mimeType": mime_type or "audio/webm", "data": encoded}},
                ],
            }
        ],
        "generationConfig": {"temperature": 0.0},
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                headers={"x-goog-api-key": settings.gemini_api_key.strip()},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
            transcript = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            return VoiceTranscribeResponse(
                transcript=transcript,
                language=language.value,
                provider="gemini_audio",
                confidence_note="Transcribed via Gemini multimodal audio.",
            )
    except Exception as exc:
        logger.warning("Gemini audio transcription failed: %s", exc)
        return VoiceTranscribeResponse(
            transcript="",
            language=language.value,
            provider="unavailable",
            confidence_note="Audio transcription failed; please edit text or use Wispr Flow / browser speech.",
        )

"""Marathi/Hindi/English Text-to-Speech helper with optional gTTS audio synthesis."""

import base64
import io
import logging

from app.models.schemas import LanguageCode, TTSSpeakRequest, TTSSpeakResponse

logger = logging.getLogger(__name__)

_GTTS_LANG_MAP = {
    LanguageCode.MR: "mr",
    LanguageCode.HI: "hi",
    LanguageCode.EN: "en",
}


def synthesize_tts(req: TTSSpeakRequest) -> TTSSpeakResponse:
    """Prepare TTS response, optionally generating base64 MP3 audio via gTTS."""
    if req.include_audio_base64:
        try:
            from gtts import gTTS

            tts_lang = _GTTS_LANG_MAP.get(req.language, "mr")
            buf = io.BytesIO()
            tts = gTTS(text=req.text, lang=tts_lang, slow=False)
            tts.write_to_fp(buf)
            audio_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            return TTSSpeakResponse(
                text=req.text,
                language=req.language.value,
                audio_base64=audio_b64,
                mime_type="audio/mpeg",
                provider="gtts",
                note="Generated Marathi/regional MP3 audio via gTTS.",
            )
        except Exception as exc:
            logger.warning("gTTS synthesis unavailable (%s); falling back to browser SpeechSynthesis.", exc)

    return TTSSpeakResponse(
        text=req.text,
        language=req.language.value,
        audio_base64=None,
        mime_type=None,
        provider="browser_speech_synthesis",
        note="Speak using browser Web SpeechSynthesis API (mr-IN / hi-IN / en-IN).",
    )

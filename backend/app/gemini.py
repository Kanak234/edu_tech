"""
gemini.py — the ONLY file that talks to Google Gemini.

WHY ONE FILE: if Google changes the SDK or we switch from an API key to Vertex AI,
only this file changes. Tests also replace (mock) just this one function.

FLOW: lecture.py and nidan.py call `generate_json(parts, schema)` -> we call
Gemini with `response_mime_type=application/json` + the Pydantic schema -> we
return a plain Python dict (or raise GeminiError with a readable message).
"""

from __future__ import annotations

import json
import logging
import re
from functools import lru_cache
from typing import Any

from .config import settings

log = logging.getLogger("vidya.gemini")


class GeminiError(RuntimeError):
    """Raised when Gemini is not configured, fails, or returns unusable JSON."""


@lru_cache(maxsize=1)
def _client():
    # lru_cache = create the client once and reuse it (creating it per request is slow).
    if not settings.ai_configured:
        raise GeminiError("Gemini is not configured (set GEMINI_API_KEY or USE_VERTEX_AI + GOOGLE_CLOUD_PROJECT).")
    from google import genai  # imported lazily so tests/demo mode run without the SDK set up

    if settings.use_vertex and settings.gcp_project:
        # Vertex AI: authenticates with the Cloud Run service account — no key in the code at all.
        return genai.Client(vertexai=True, project=settings.gcp_project, location=settings.gcp_location)
    return genai.Client(api_key=settings.gemini_api_key)


def youtube_part(url: str):
    """A Gemini 'part' that points at a YouTube video — Gemini watches the video itself."""
    from google.genai import types

    return types.Part(file_data=types.FileData(file_uri=url, mime_type="video/*"))


def image_part(data: bytes, mime_type: str):
    """A Gemini 'part' holding an uploaded image (the NIDAN worksheet photo)."""
    from google.genai import types

    return types.Part.from_bytes(data=data, mime_type=mime_type)


def _parse_json(text: str) -> dict[str, Any]:
    # Gemini normally returns clean JSON in JSON mode, but sometimes wraps it in
    # ```json fences — strip them so json.loads never fails for that reason.
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", (text or "").strip())
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise GeminiError(f"Gemini returned invalid JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise GeminiError("Gemini returned JSON that is not an object.")
    return data


def generate_json(parts: list[Any], schema: type, *, temperature: float = 0.3) -> dict[str, Any]:
    """
    Send `parts` (text / video / image) to Gemini and get back a dict that
    follows `schema`. Low temperature (0.3) = consistent, factual answers.
    """
    from google.genai import types

    try:
        response = _client().models.generate_content(
            model=settings.gemini_model,
            contents=parts,
            config=types.GenerateContentConfig(
                temperature=temperature,
                response_mime_type="application/json",
                response_schema=schema,
            ),
        )
    except GeminiError:
        raise
    except Exception as exc:  # network errors, quota, unsupported video ...
        log.warning("Gemini call failed: %s", exc)
        raise GeminiError(f"Gemini request failed: {exc}") from exc

    # `.parsed` is filled when the SDK could map the JSON onto the schema.
    parsed = getattr(response, "parsed", None)
    if parsed is not None and hasattr(parsed, "model_dump"):
        return parsed.model_dump()
    return _parse_json(getattr(response, "text", "") or "")

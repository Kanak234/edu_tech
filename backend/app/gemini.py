"""
gemini.py — the ONLY file that talks to the AI models.
PRIMARY: Google Gemini (video, images, text).
BACKUP:  NVIDIA Nemotron — only for TEXT tasks, only when Gemini fails (quota/limit/outage).
Every result carries "_provider" ("gemini" or "nemotron") so the app can show HONESTLY
which model answered (callers turn it into the `source` label shown in the UI).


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
    if not settings.gemini_configured:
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
    Send `parts` (text / video / image) to Gemini and get back a dict that follows
    `schema`. If Gemini fails and the request is TEXT-ONLY, retry once with Nemotron.
    The returned dict has "_provider" = "gemini" | "nemotron".
    """
    try:
        return {**_gemini_json(parts, schema, temperature), "_provider": "gemini"}
    except GeminiError as gem_err:
        text_only = all(isinstance(p, str) for p in parts)
        if not (text_only and settings.nemotron_configured):
            raise
        log.warning("Gemini failed (%s) — using Nemotron backup", gem_err)
        return {**_nemotron_json("\n\n".join(parts), schema, temperature), "_provider": "nemotron"}


def _nemotron_json(prompt: str, schema: type, temperature: float) -> dict[str, Any]:
    """
    Nemotron via NVIDIA's OpenAI-compatible /chat/completions endpoint (plain HTTPS, no SDK).
    We paste the JSON schema into the instructions and VALIDATE the answer with Pydantic,
    so a backup answer has exactly the same shape as a Gemini answer.
    """
    import urllib.request

    schema_json = json.dumps(schema.model_json_schema())
    body = json.dumps({
        "model": settings.nemotron_model,
        "temperature": temperature,
        "max_tokens": 6000,
        "messages": [
            {"role": "system", "content": "You are a precise teacher. Reply with ONE valid JSON object only — "
                                          "no markdown, no explanations — that matches this JSON Schema:\n" + schema_json},
            {"role": "user", "content": prompt},
        ],
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{settings.nemotron_base_url}/chat/completions", data=body, method="POST",
        headers={"Authorization": f"Bearer {settings.nemotron_api_key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:  # noqa: S310 (configured https endpoint)
            payload = json.loads(resp.read().decode("utf-8"))
        text = payload["choices"][0]["message"]["content"] or ""
    except Exception as exc:
        raise GeminiError(f"Nemotron backup failed: {exc}") from exc
    # Some reasoning models print <think>…</think> first — keep only the JSON object.
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.S)
    start, end = text.find("{"), text.rfind("}")
    data = _parse_json(text[start:end + 1] if start != -1 and end > start else text)
    try:
        return schema.model_validate(data).model_dump()
    except Exception as exc:
        raise GeminiError(f"Nemotron returned JSON in the wrong shape: {exc}") from exc


def _gemini_json(parts: list[Any], schema: type, temperature: float) -> dict[str, Any]:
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

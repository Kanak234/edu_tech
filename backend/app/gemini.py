"""
gemini.py — the ONLY file that talks to the AI models.
PRIMARY: Google Gemini (images, text).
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


# ── Time budget ───────────────────────────────────────────────────────────────
# WHY: Vercel kills any request after 60 s and shows a 504 page. Before this, Gemini (4 models) →
# Gemma → Nemotron (45 s) had no shared clock, so a slow day added up to 60 s+ = "Request failed 504".
# Now ONE deadline is set per request; every step only gets the seconds that are left, and steps are
# skipped when too little time remains. The caller then shows the offline pack instead of a 504.
import contextvars
import time as _time

_DEADLINE: contextvars.ContextVar[float] = contextvars.ContextVar("ai_deadline", default=0.0)


def _left() -> float:
    """Seconds left in this request's AI budget (large number when no budget is set)."""
    d = _DEADLINE.get()
    return 1e9 if not d else d - _time.monotonic()


def _step_timeout(cap: float) -> float:
    """Timeout for ONE provider call: never more than `cap`, never past the deadline (2 s spare)."""
    return max(1.0, min(cap, _left() - 2.0))


MIN_STEP = 8.0  # a full JSON answer needs at least ~8 s; with less time left we skip the step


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


def generate_json(parts: list[Any], schema: type, *, temperature: float = 0.3,
                  budget: float | None = None) -> dict[str, Any]:
    """
    Send `parts` (text / image) to the AI and get back a dict that follows `schema`.
    Order (each step only if the one before failed):
      1. Gemini (3.8 Flash → 3.6 Flash → Flash-Lite …)        — best quality
      2. Gemma 4 (Google's OPEN model, same API key)          — text AND photos, free tier
      3. Nemotron (NVIDIA, text only)                          — last backup
    The returned dict has "_provider" = "gemini" | "gemma" | "nemotron" (shown honestly in the UI).
    """
    budget = settings.ai_budget_sec if budget is None else budget
    token = _DEADLINE.set(_time.monotonic() + budget) if budget else None
    try:
        return _chain(parts, schema, temperature)
    finally:
        if token is not None:
            _DEADLINE.reset(token)


def _chain(parts: list[Any], schema: type, temperature: float) -> dict[str, Any]:
    errors = []
    try:
        return {**_gemini_json(parts, schema, temperature), "_provider": "gemini"}
    except GeminiError as gem_err:
        errors.append(f"Gemini: {_short(gem_err)}")
        log.warning("Gemini failed (%s) — trying Gemma", gem_err)
    if settings.gemma_models and settings.gemini_configured and _left() < MIN_STEP:
        errors.append("Gemma: skipped (time up)")
    elif settings.gemma_models and settings.gemini_configured:
        try:
            return {**_gemma_json(parts, schema, temperature), "_provider": "gemma"}
        except GeminiError as gemma_err:
            errors.append(f"Gemma: {_short(gemma_err)}")
            log.warning("Gemma failed (%s)", gemma_err)
    text_only = all(isinstance(p, str) for p in parts)
    if text_only and settings.nemotron_configured and _left() < MIN_STEP:
        errors.append("Nemotron: skipped (time up)")
    elif text_only and settings.nemotron_configured:
        try:
            return {**_nemotron_json("\n\n".join(parts), schema, temperature), "_provider": "nemotron"}
        except GeminiError as nem_err:
            errors.append(f"Nemotron: {_short(nem_err)}")
    # Report EVERY reason — otherwise the user only sees the last one and never learns the real cause.
    raise GeminiError(" | ".join(errors))


def _gemma_json(parts: list[Any], schema: type, temperature: float) -> dict[str, Any]:
    """Gemma 4 through the Gemini API. Gemma has no strict JSON mode, so (like Nemotron) we put the
    JSON Schema in the prompt, then parse + validate the reply with the same Pydantic schema."""
    from google.genai import types

    instr = ("Reply with ONE valid JSON object only — no markdown, no explanations — that matches this "
             "JSON Schema:\n" + json.dumps(schema.model_json_schema()))
    last = None
    for model in settings.gemma_models:
        if _left() < MIN_STEP:
            break
        try:
            resp = _client().models.generate_content(
                model=model, contents=[*parts, instr],
                config=types.GenerateContentConfig(
                    temperature=temperature,
                    http_options=types.HttpOptions(timeout=int(_step_timeout(30) * 1000)),
                ),
            )
            data = _parse_json(re.sub(r"<think>.*?</think>", "", resp.text or "", flags=re.S))
            return schema.model_validate(data).model_dump()
        except Exception as exc:  # model missing / quota / bad JSON → next Gemma model
            last = exc
            log.warning("Gemma %s failed: %s", model, exc)
    raise GeminiError(f"Gemma failed: {last}")


def _short(err: Exception) -> str:
    from .lecture import short_reason  # lazy: lecture imports this module
    return short_reason(err)


def _gemini_retryable(exc: Exception) -> bool:
    msg = str(exc).lower()
    timeout = "timed out" in msg or "timeout" in msg or "deadline" in msg or "503" in msg or "unavailable" in msg
    return timeout or "429" in msg or "resource_exhausted" in msg or "quota" in msg or "404" in msg or "not found" in msg or "no longer available" in msg


def _nemotron_json(prompt: str, schema: type, temperature: float) -> dict[str, Any]:
    """
    Nemotron via NVIDIA's OpenAI-compatible /chat/completions endpoint (plain HTTPS, no SDK).
    We paste the JSON schema into the instructions and VALIDATE the answer with Pydantic,
    so a backup answer has exactly the same shape as a Gemini answer.
    """
    import urllib.request

    import urllib.error

    schema_json = json.dumps(schema.model_json_schema())

    def call(no_thinking: bool, model: str) -> dict:
        msg = {
            "model": model,
            "temperature": temperature,
            "max_tokens": 4000,
            "messages": [
                # "detailed thinking off" = NVIDIA's switch to skip the long reasoning phase. WHY: with
                # thinking on, the big model takes 60 s+ and Vercel kills the request (504).
                {"role": "system", "content": ("detailed thinking off\n/no_think\n" if no_thinking else "")
                    + "You are a precise teacher. Reply with ONE valid JSON object only — "
                      "no markdown, no explanations — that matches this JSON Schema:\n" + schema_json},
                {"role": "user", "content": prompt},
            ],
        }
        if no_thinking:
            msg["chat_template_kwargs"] = {"enable_thinking": False, "thinking": False}  # Nemotron 3 switch
        req = urllib.request.Request(
            f"{settings.nemotron_base_url}/chat/completions", data=json.dumps(msg).encode("utf-8"), method="POST",
            headers={"Authorization": f"Bearer {settings.nemotron_api_key}", "Content-Type": "application/json"},
        )
        # timeout < Vercel's 60 s cap, so we fail cleanly (offline pack) instead of a 504 page.
        with urllib.request.urlopen(req, timeout=_step_timeout(settings.nemotron_timeout)) as resp:  # noqa: S310
            return json.loads(resp.read().decode("utf-8"))

    def call_model(model: str) -> dict:
        try:
            return call(True, model)
        except urllib.error.HTTPError as http_err:
            if http_err.code != 400:
                raise
            return call(False, model)  # this model does not know the no-thinking switch — plain call

    # Main backup model first, then the optional second one.
    models = [settings.nemotron_model] + (
        [settings.nemotron_fast_model] if settings.nemotron_fast_model and settings.nemotron_fast_model != settings.nemotron_model else [])
    errors = []
    payload = None
    for model in models:
        if _left() < MIN_STEP:
            errors.append(f"{model.split('/')[-1]}: skipped (time up)")
            break
        try:
            payload = call_model(model)
            break
        except Exception as exc:
            errors.append(f"{model.split('/')[-1]}: {str(exc)[:80]}")
            log.warning("Nemotron model %s failed: %s", model, exc)
    if payload is None:
        raise GeminiError("Nemotron backup failed (" + "; ".join(errors) + ")")
    try:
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


def ping() -> dict[str, Any]:
    """Tiny live check of EVERY configured model for /api/health?deep=1.
    Shows per model: ok / quota used up / key rejected / timeout — so we know which one works."""
    import time
    import urllib.request
    from .lecture import short_reason  # lazy: lecture imports this module
    out: dict[str, Any] = {}
    gem: dict[str, str] = {}
    for model in [settings.gemini_model, *[m for m in settings.gemini_fallback_models if m != settings.gemini_model]]:
        try:
            from google.genai import types
            _client().models.generate_content(model=model, contents=["Reply with: ok"],
                                              config=types.GenerateContentConfig(max_output_tokens=5))
            gem[model] = "ok"
        except Exception as exc:
            gem[model] = short_reason(exc)
    out["gemini"] = gem
    gm: dict[str, str] = {}
    for model in settings.gemma_models:
        try:
            _client().models.generate_content(model=model, contents=["Reply with: ok"])
            gm[model] = "ok"
        except Exception as exc:
            gm[model] = short_reason(exc)
    out["gemma"] = gm
    if not settings.nemotron_configured:
        out["nemotron"] = "not configured"
        return out
    nem: dict[str, str] = {}
    for model in [m for m in dict.fromkeys([settings.nemotron_model, settings.nemotron_fast_model]) if m]:
        t0 = time.time()
        try:
            req = urllib.request.Request(
                f"{settings.nemotron_base_url}/chat/completions", method="POST",
                data=json.dumps({"model": model, "max_tokens": 5,
                                 "messages": [{"role": "system", "content": "detailed thinking off\n/no_think"},
                                              {"role": "user", "content": "Reply with: ok"}]}).encode("utf-8"),
                headers={"Authorization": f"Bearer {settings.nemotron_api_key}", "Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=15) as resp:  # noqa: S310
                resp.read()
            nem[model] = f"ok ({time.time() - t0:.1f}s)"
        except Exception as exc:
            nem[model] = f"{str(exc)[:120]} ({time.time() - t0:.1f}s)"
    out["nemotron"] = nem
    return out


def _gemini_json(parts: list[Any], schema: type, temperature: float) -> dict[str, Any]:
    from google.genai import types

    models = [settings.gemini_model] + [m for m in settings.gemini_fallback_models if m != settings.gemini_model]
    response = None
    for i, model in enumerate(models):
        if i and _left() < MIN_STEP:
            raise GeminiError("Gemini request failed: time up before the next model")
        # First model may use up to gemini_step_sec; it still leaves room for Gemma/Nemotron.
        cap = settings.gemini_step_sec if i == 0 else 15
        try:
            response = _client().models.generate_content(
                model=model,
                contents=parts,
                config=types.GenerateContentConfig(
                    http_options=types.HttpOptions(timeout=int(_step_timeout(cap) * 1000)),
                    temperature=temperature,
                    response_mime_type="application/json",
                    response_schema=schema,
                ),
            )
            break
        except GeminiError:
            raise
        except Exception as exc:  # network errors, quota, retired model ...
            log.warning("Gemini call failed on %s: %s", model, exc)
            # Quota over / model missing → the next model has its own limit; anything else → stop.
            if i == len(models) - 1 or not _gemini_retryable(exc):
                raise GeminiError(f"Gemini request failed: {exc}") from exc

    # `.parsed` is filled when the SDK could map the JSON onto the schema.
    parsed = getattr(response, "parsed", None)
    if parsed is not None and hasattr(parsed, "model_dump"):
        return parsed.model_dump()
    return _parse_json(getattr(response, "text", "") or "")

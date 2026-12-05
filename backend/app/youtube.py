"""
youtube.py — everything about YouTube links: checking them, finding the video id,
getting the title, and getting the transcript (captions).

WHY: Users paste links in many forms (youtu.be/..., /shorts/..., ?v=...&t=30s).
We turn every form into one clean 11-character video id, which is also our cache key.
The transcript is the BACKUP path: if Gemini cannot watch the video directly,
we send it the captions as text instead.

FLOW: lecture.py -> parse_video_id() -> (Gemini video) or fetch_transcript() fallback.
"""

from __future__ import annotations

import json
import logging
import re
import urllib.parse
import urllib.request

log = logging.getLogger("vidya.youtube")

_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
_YT_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be"}


def parse_video_id(url: str) -> str | None:
    """Return the 11-char video id, or None if this is not a YouTube video link."""
    try:
        parsed = urllib.parse.urlparse(url.strip())
    except ValueError:
        return None
    host = (parsed.hostname or "").lower()
    if host not in _YT_HOSTS:
        return None

    candidate = None
    if host.endswith("youtu.be"):
        candidate = parsed.path.lstrip("/").split("/")[0]  # youtu.be/<id>
    elif parsed.path == "/watch":
        candidate = urllib.parse.parse_qs(parsed.query).get("v", [None])[0]  # watch?v=<id>
    else:
        # /shorts/<id>, /embed/<id>, /live/<id>, /v/<id>
        m = re.match(r"^/(?:shorts|embed|live|v)/([^/?#]+)", parsed.path)
        candidate = m.group(1) if m else None

    return candidate if candidate and _ID_RE.match(candidate) else None


def canonical_url(video_id: str) -> str:
    """One standard URL form for Gemini and for the cache."""
    return f"https://www.youtube.com/watch?v={video_id}"


def fetch_title(video_id: str, timeout: float = 4.0) -> str | None:
    """Video title via YouTube's public oEmbed endpoint (no API key needed). Optional."""
    endpoint = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(canonical_url(video_id))
    try:
        with urllib.request.urlopen(endpoint, timeout=timeout) as resp:  # noqa: S310 (fixed https host)
            return json.loads(resp.read().decode("utf-8")).get("title")
    except Exception as exc:  # title is nice-to-have; never fail the request because of it
        log.info("oEmbed title lookup failed for %s: %s", video_id, exc)
        return None


def fetch_transcript(video_id: str, max_chars: int = 60_000) -> str | None:
    """
    Captions as text with [mm:ss] markers so Gemini can still give timestamps.
    Tries Hindi and English captions. Returns None when the video has no captions.
    """
    try:
        from youtube_transcript_api import YouTubeTranscriptApi
    except ImportError:
        return None

    try:
        api = YouTubeTranscriptApi()
        fetched = api.fetch(video_id, languages=["en", "hi", "en-IN", "en-US"])
        snippets = [(float(s.start), str(s.text)) for s in fetched]
    except Exception as exc:
        log.info("Transcript not available for %s: %s", video_id, exc)
        return None

    lines, total = [], 0
    for start, text in snippets:
        line = f"[{int(start) // 60:02d}:{int(start) % 60:02d}] {text.strip()}"
        total += len(line)
        if total > max_chars:  # keep the prompt a sensible size (cost + speed)
            break
        lines.append(line)
    return "\n".join(lines) if lines else None

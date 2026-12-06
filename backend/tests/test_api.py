"""
test_api.py — automatic checks for the backend. Run:  cd backend && python -m pytest -q

WHY: before a demo we must KNOW every route works. Gemini is replaced by a fake
(`fake_generate`) so tests are free, fast and run without internet.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

# Settings are read at import time, so configure the environment FIRST.
_TMP = tempfile.mkdtemp(prefix="vidya-test-")
os.environ["DATA_DIR"] = _TMP
os.environ["GEMINI_API_KEY"] = "test-key"
os.environ["STATIC_DIR"] = str(Path(_TMP) / "no-frontend")
os.environ["AI_REQUESTS_PER_MINUTE"] = "1000"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import gemini, lecture, main, youtube  # noqa: E402
from app.config import settings  # noqa: E402
from app.simulations import sanitize_simulation  # noqa: E402

client = TestClient(main.app)

FAKE_LECTURE = {
    "title": "Newton's Laws", "subject": "Physics", "summary": "Three laws of motion.",
    "notes": [{"timestamp_sec": 30, "heading": "First law", "points": ["Inertia"]},
              {"timestamp_sec": -5, "heading": "Empty", "points": []}],
    "key_concepts": [{"term": "Inertia", "explanation": "Resistance to change in motion."}],
    "quiz": [
        {"question": "Q1", "options": ["a", "b", "c", "d"], "answer_index": 2, "explanation": "e",
         "concept": "Inertia", "timestamp_sec": 30},
        {"question": "Broken", "options": ["a", "b"], "answer_index": 0, "explanation": "",
         "concept": "", "timestamp_sec": 0},
        {"question": "Bad index", "options": ["a", "b", "c", "d"], "answer_index": 9, "explanation": "",
         "concept": "", "timestamp_sec": 0},
    ],
    "mindmap_root": "Newton", "mindmap": [{"label": "Laws", "children": ["1st", "2nd", "3rd"]}],
    "simulation": {"template_id": "projectile", "title": "Throw", "explanation": "x", "try_this": ["a"],
                   "params": [{"name": "velocity", "value": 9999}, {"name": "angle", "value": 30}]},
}

FAKE_NIDAN = {
    "detected_subject": "subtraction", "transcription": "52-27=35",
    "items": [
        {"question": "52-27", "child_answer": "35", "correct_answer": "25", "is_correct": False,
         "error_type": "Smaller From Larger", "explanation": "no borrow"},
        {"question": "40-18", "child_answer": "38", "correct_answer": "22", "is_correct": False,
         "error_type": "smaller_from_larger", "explanation": "no borrow"},
        {"question": "63-21", "child_answer": "42", "correct_answer": "42", "is_correct": True,
         "error_type": "none", "explanation": ""},
    ],
    "error_patterns": [{"error_type": "smaller_from_larger", "count": 99, "description": "borrowing"}],
    "learning_level": "no borrowing", "root_cause": "place value",
    "practice": [{"question": "32-17", "answer": "15", "hint": "borrow"}],
    "teacher_tip": "bundles", "parent_message_hindi": "Shabaash",
}


@pytest.fixture
def fake_gemini(monkeypatch):
    calls = []

    def fake_generate(parts, schema, temperature=0.3):
        calls.append(schema.__name__)
        return FAKE_LECTURE if schema.__name__ == "LectureAI" else FAKE_NIDAN

    monkeypatch.setattr(gemini, "generate_json", fake_generate)
    return calls


# --- YouTube link parsing ---------------------------------------------------
@pytest.mark.parametrize("url,expected", [
    ("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"),
    ("https://youtu.be/dQw4w9WgXcQ?t=42", "dQw4w9WgXcQ"),
    ("https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
    ("https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x", "dQw4w9WgXcQ"),
    ("https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
    ("https://vimeo.com/123", None),
    ("https://www.youtube.com/watch?v=short", None),
    ("https://evil.com/watch?v=dQw4w9WgXcQ", None),
])
def test_parse_video_id(url, expected):
    assert youtube.parse_video_id(url) == expected


# --- Simulation safety ------------------------------------------------------
def test_sanitize_clamps_and_fills_defaults():
    sim = sanitize_simulation({"template_id": "projectile", "params": [{"name": "velocity", "value": 9999}]})
    assert sim["params"] == {"velocity": 50, "angle": 45, "gravity": 9.8}


def test_sanitize_rejects_unknown_template():
    assert sanitize_simulation({"template_id": "rocket_launch", "params": []}) is None
    assert sanitize_simulation({"template_id": "none", "params": []}) is None


# --- Routes -----------------------------------------------------------------
def test_health_and_catalog():
    assert client.get("/api/health").json()["status"] == "ok"
    catalog = client.get("/api/simulations").json()
    assert len(catalog) == 14 and catalog["dna"]["subject"] == "Biology" and catalog["pendulum"]["params"]["length"]["max"] == 4


def test_lecture_analysis_normalizes_and_caches(fake_gemini):
    url = "https://www.youtube.com/watch?v=aaaaaaaaaaa"
    r = client.post("/api/lecture", json={"url": url, "language": "hinglish"})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["video_id"] == "aaaaaaaaaaa" and data["source"] == "gemini-video"
    assert len(data["quiz"]) == 1  # 2 broken questions dropped
    assert len(data["notes"]) == 1  # empty section dropped
    assert data["simulation"]["params"]["velocity"] == 50  # clamped
    # Second call comes from cache -> Gemini NOT called again.
    r2 = client.post("/api/lecture", json={"url": url, "language": "hinglish"})
    assert r2.json()["cached"] is True and fake_gemini.count("LectureAI") == 1
    # Open by id + appears in recent list
    assert client.get(f"/api/lecture/{data['id']}").status_code == 200
    assert any(x["id"] == data["id"] for x in client.get("/api/lectures/recent").json())


def test_lecture_falls_back_to_transcript(monkeypatch):
    calls = []

    def flaky(parts, schema, temperature=0.3):
        calls.append(len(parts))
        if len(parts) == 2:  # video part + prompt -> simulate "cannot open video"
            raise gemini.GeminiError("video not supported")
        return FAKE_LECTURE

    monkeypatch.setattr(gemini, "generate_json", flaky)
    monkeypatch.setattr(youtube, "fetch_transcript", lambda vid: "[00:01] hello class")
    r = client.post("/api/lecture", json={"url": "https://youtu.be/bbbbbbbbbbb", "refresh": True})
    assert r.status_code == 200 and r.json()["source"] == "gemini-transcript" and calls == [2, 1]


def test_lecture_bad_link():
    r = client.post("/api/lecture", json={"url": "https://example.com/video"})
    assert r.status_code == 400


def test_lecture_demo_mode():
    r = client.post("/api/lecture", json={"url": "https://youtu.be/ccccccccccc", "demo": True})
    data = r.json()
    assert r.status_code == 200 and data["source"] == "demo" and data["video_id"] is None
    assert len(data["quiz"]) == 5 and data["simulation"]["template_id"] in {"projectile", "bst"}


def test_nidan_diagnosis_and_dashboard(fake_gemini):
    files = {"photo": ("sheet.png", b"\x89PNG fake", "image/png")}
    r = client.post("/api/nidan", files=files, data={"student": "Aarav", "grade": "3", "subject": "subtraction"})
    assert r.status_code == 200, r.text
    rep = r.json()
    assert rep["score"] == {"correct": 1, "total": 3}
    # Pattern counts are recomputed from items (AI said 99, real count is 2).
    assert rep["error_patterns"] == [{"error_type": "smaller_from_larger", "count": 2, "description": "borrowing"}]
    dash = client.get("/api/nidan/reports").json()
    assert dash["summary"]["columns"][0] == "smaller_from_larger"
    assert client.delete(f"/api/nidan/reports/{rep['id']}").status_code == 200
    assert client.delete(f"/api/nidan/reports/{rep['id']}").status_code == 404


def test_nidan_rejects_bad_file(fake_gemini):
    r = client.post("/api/nidan", files={"photo": ("a.txt", b"hello", "text/plain")})
    assert r.status_code == 400


def test_nidan_demo_not_saved():
    before = len(client.get("/api/nidan/reports").json()["reports"])
    r = client.post("/api/nidan", data={"demo": "true"})
    assert r.status_code == 200 and r.json()["source"] == "demo"
    assert len(client.get("/api/nidan/reports").json()["reports"]) == before


def test_demo_when_ai_not_configured(monkeypatch):
    object.__setattr__(settings, "gemini_api_key", "")
    try:
        monkeypatch.setattr(youtube, "fetch_title", lambda vid: "Binary search tree in one shot")
        r = client.post("/api/lecture", json={"url": "https://youtu.be/ddddddddddd"})
        assert r.json()["source"] == "demo" and r.json()["simulation"]["template_id"] == "bst"
        assert client.get("/api/health").json()["demo_mode"] is True
    finally:
        object.__setattr__(settings, "gemini_api_key", "test-key")


def test_unknown_api_route_is_json_404():
    r = client.get("/api/does-not-exist")
    assert r.status_code == 404 and "Unknown API route" in r.json()["detail"]


def test_rate_limit(monkeypatch, fake_gemini):
    object.__setattr__(settings, "ai_requests_per_minute", 2)
    main._hits.clear()
    try:
        codes = [client.post("/api/lecture", json={"url": "https://youtu.be/eeeeeeeeeee"}).status_code for _ in range(3)]
        assert codes == [200, 200, 429]
    finally:
        object.__setattr__(settings, "ai_requests_per_minute", 1000)
        main._hits.clear()


def test_prompt_mentions_templates_and_language():
    p = lecture.build_prompt("hinglish")
    assert "projectile" in p and "bst" in p and "Hinglish" in p


# --- Doubt poochho ------------------------------------------------------------
def test_doubt_uses_video_then_notes_fallback(monkeypatch, fake_gemini):
    lesson = client.post("/api/lecture", json={"url": "https://youtu.be/fffffffffff", "refresh": True}).json()
    calls = []

    def doubt_ai(parts, schema, temperature=0.3):
        calls.append(len(parts))
        if len(parts) == 2:
            raise gemini.GeminiError("video unavailable")
        return {"answer": "Inertia means...", "timestamp_sec": 30, "follow_up": "What is mass?"}

    monkeypatch.setattr(gemini, "generate_json", doubt_ai)
    r = client.post("/api/doubt", json={"lesson_id": lesson["id"], "question": "What is inertia?"})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["source"] == "gemini-notes" and d["timestamp_sec"] == 30 and calls == [2, 1]


def test_doubt_demo_lesson_answers_from_concepts():
    r = client.post("/api/doubt", json={"lesson_id": "demo-projectile-x", "question": "what is range?"})
    assert r.status_code == 200 and r.json()["source"] == "demo"
    assert r.json()["answer"].startswith("Range")


def test_doubt_validates_question():
    assert client.post("/api/doubt", json={"lesson_id": "x", "question": "a"}).status_code == 422


# --- Teacher PIN --------------------------------------------------------------
def test_teacher_pin_protects_reports():
    object.__setattr__(settings, "teacher_pin", "4321")
    try:
        assert client.get("/api/nidan/reports").status_code == 401
        assert client.get("/api/nidan/reports", headers={"X-Teacher-Pin": "0000"}).status_code == 401
        assert client.get("/api/nidan/reports", headers={"X-Teacher-Pin": "4321"}).status_code == 200
        assert client.delete("/api/nidan/reports/abc").status_code == 401
        assert client.get("/api/health").json()["teacher_pin_required"] is True
    finally:
        object.__setattr__(settings, "teacher_pin", "")


# --- Gemini primary, Nemotron backup (honest labels) ---------------------------
def test_nemotron_backup_only_for_text_and_labelled(monkeypatch):
    def gemini_down(parts, schema, temperature):
        raise gemini.GeminiError("429 quota exceeded")

    seen = []

    def fake_nemotron(prompt, schema, temperature):
        seen.append(prompt[:20])
        return FAKE_LECTURE

    monkeypatch.setattr(gemini, "_gemini_json", gemini_down)
    monkeypatch.setattr(gemini, "_nemotron_json", fake_nemotron)
    monkeypatch.setattr(youtube, "fetch_transcript", lambda vid: "[00:01] hello class")
    object.__setattr__(settings, "nemotron_api_key", "nv-test")
    try:
        # Video part is not text -> no backup for that call; captions (text) -> Nemotron answers.
        r = client.post("/api/lecture", json={"url": "https://youtu.be/ggggggggggg", "refresh": True})
        assert r.status_code == 200, r.text
        assert r.json()["source"] == "nemotron-transcript"
        assert len(seen) == 1
        # Images never go to the text-only backup.
        with pytest.raises(gemini.GeminiError):
            gemini.generate_json([b"img-bytes-placeholder", "prompt"], object)
        assert client.get("/api/health").json()["backup"]
    finally:
        object.__setattr__(settings, "nemotron_api_key", "")


def test_nemotron_parses_think_tags_and_validates(monkeypatch):
    import io
    import json as _json
    import urllib.request

    from app.schemas import DoubtAI

    reply = {"choices": [{"message": {"content": "<think>hmm</think>```json\n{\"answer\": \"A\", \"timestamp_sec\": 5, \"follow_up\": \"B\"}\n```"}}]}

    class FakeResp(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    monkeypatch.setattr(urllib.request, "urlopen", lambda req, timeout=0: FakeResp(_json.dumps(reply).encode()))
    out = gemini._nemotron_json("q", DoubtAI, 0.2)
    assert out == {"answer": "A", "timestamp_sec": 5, "follow_up": "B"}


# --- Class 6–12 topic library -------------------------------------------------
def test_curriculum_lists_all_classes_and_links():
    topics = client.get("/api/curriculum").json()
    assert {t["cls"] for t in topics} == set(range(6, 13))
    assert {"Science", "Maths", "Social Science", "Physics", "Chemistry", "Biology"} <= {t["subject"] for t in topics}
    t = topics[0]
    assert t["links"]["ncert_textbook"].startswith("https://ncert.nic.in")
    assert len({x["id"] for x in topics}) == len(topics)  # unique ids


def test_topic_pack_ai_then_cached_and_openable(fake_gemini):
    topic = client.get("/api/curriculum").json()[0]
    r = client.post("/api/topic", json={"topic_id": topic["id"]})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["source"] == "gemini-topic" and d["topic"]["cls"] == topic["cls"] and d["links"]
    assert client.post("/api/topic", json={"topic_id": topic["id"]}).json()["cached"] is True
    assert client.get(f"/api/lecture/{d['id']}").status_code == 200


def test_topic_pack_offline_when_ai_fails(monkeypatch):
    def down(parts, schema, temperature=0.3):
        raise gemini.GeminiError("quota")

    monkeypatch.setattr(gemini, "generate_json", down)
    topic = next(t for t in client.get("/api/curriculum").json() if t["lab"] == "dna")
    d = client.post("/api/topic", json={"topic_id": topic["id"], "refresh": True}).json()
    assert d["source"] == "demo" and d["notes"] and d["simulation"]["template_id"] == "dna"


def test_topic_unknown():
    assert client.post("/api/topic", json={"topic_id": "nope"}).status_code == 404


def test_ask_question_on_topic_uses_ai_with_topic_context(monkeypatch):
    seen = []

    def ai(parts, schema, temperature=0.3):
        seen.append(parts)
        return {"answer": "Because F = ma.", "timestamp_sec": -1, "follow_up": "What is inertia?"}

    monkeypatch.setattr(gemini, "generate_json", ai)
    topic = next(t for t in client.get("/api/curriculum").json() if t["title"] == "Force and Laws of Motion")
    d = client.post("/api/doubt", json={"lesson_id": f"topic:{topic['id']}", "question": "Why do we fall forward when a bus stops?"}).json()
    assert d["answer"] == "Because F = ma." and d["source"] == "gemini-notes"
    assert "Class 9 Science" in seen[0][0] and "Newton" in seen[0][0]

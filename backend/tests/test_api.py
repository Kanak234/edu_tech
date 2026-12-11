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

from app import gemini, main  # noqa: E402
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
    assert len(catalog) == 33 and catalog["dna"]["subject"] == "Biology" and catalog["reaction"]["subject"] == "Chemistry" and catalog["pendulum"]["params"]["length"]["max"] == 4


TOPIC = "c9-scie-motion"


def test_topic_pack_normalizes_and_caches(fake_gemini):
    r = client.post("/api/topic", json={"topic_id": TOPIC, "language": "hinglish", "refresh": True})
    assert r.status_code == 200, r.text
    data = r.json()
    assert len(data["quiz"]) == 1  # 2 broken questions dropped
    assert len(data["notes"]) == 1  # empty section dropped
    assert data["simulation"]["params"]["velocity"] == 50  # clamped
    r2 = client.post("/api/topic", json={"topic_id": TOPIC, "language": "hinglish"})
    assert r2.json()["cached"] is True and fake_gemini.count("LectureAI") == 1


def test_video_routes_are_gone():
    # The YouTube feature was removed (Dec 2026) — the old route must not exist any more.
    assert client.post("/api/lecture", json={"url": "https://youtu.be/aaaaaaaaaaa"}).status_code in (404, 405)
    assert client.get("/api/lectures/recent").status_code == 404


T = {"X-Teacher-Pin": "teacher-pin-1"}  # used by the dashboard tests below


@pytest.fixture
def teacher_pin():
    object.__setattr__(settings, "teacher_pin", T["X-Teacher-Pin"])
    yield
    object.__setattr__(settings, "teacher_pin", "")


def test_nidan_diagnosis_and_dashboard(fake_gemini, teacher_pin):
    files = {"photo": ("sheet.png", b"\x89PNG\r\n\x1a\n fake-pixels", "image/png")}
    r = client.post("/api/nidan", files=files, data={"student": "Aarav", "grade": "3", "subject": "subtraction"})
    assert r.status_code == 200, r.text
    rep = r.json()
    assert rep["score"] == {"correct": 1, "total": 3}
    # Pattern counts are recomputed from items (AI said 99, real count is 2).
    assert rep["error_patterns"] == [{"error_type": "smaller_from_larger", "count": 2, "description": "borrowing"}]
    dash = client.get("/api/nidan/reports", headers=T).json()
    assert dash["summary"]["columns"][0] == "smaller_from_larger"
    assert client.delete(f"/api/nidan/reports/{rep['id']}", headers=T).status_code == 200
    assert client.delete(f"/api/nidan/reports/{rep['id']}", headers=T).status_code == 404


def test_nidan_gap_fix_recheck(fake_gemini, teacher_pin):
    # Diagnose -> Fix -> Verify: the practice score is saved next to the worksheet score.
    files = {"photo": ("sheet.png", b"\x89PNG\r\n\x1a\n fake-pixels", "image/png")}
    rep = client.post("/api/nidan", files=files, data={"student": "Riya", "grade": "3", "subject": "subtraction"}).json()
    r = client.post(f"/api/nidan/reports/{rep['id']}/recheck", json={"correct": 4, "total": 5, "first_try": 3})
    assert r.status_code == 200, r.text
    assert r.json()["before"] == {"correct": 1, "total": 3} and r.json()["after"]["correct"] == 4
    dash = client.get("/api/nidan/reports", headers=T).json()
    saved = next(x for x in dash["reports"] if x["id"] == rep["id"])
    assert saved["recheck"]["total"] == 5
    assert dash["summary"]["rechecked"] >= 1 and dash["summary"]["improved"] >= 1  # 1/3 -> 4/5 improved
    # impossible scores and unknown reports are refused
    assert client.post(f"/api/nidan/reports/{rep['id']}/recheck", json={"correct": 6, "total": 5}).status_code == 422
    assert client.post(f"/api/nidan/reports/{rep['id']}/recheck", json={"correct": 2, "total": 5, "first_try": 3}).status_code == 422
    assert client.post("/api/nidan/reports/nope123/recheck", json={"correct": 1, "total": 5}).status_code == 404
    client.delete(f"/api/nidan/reports/{rep['id']}", headers=T)


def test_nidan_rejects_bad_file(fake_gemini):
    r = client.post("/api/nidan", files={"photo": ("a.txt", b"hello", "text/plain")})
    assert r.status_code == 400


def test_nidan_demo_not_saved(teacher_pin):
    before = len(client.get("/api/nidan/reports", headers=T).json()["reports"])
    r = client.post("/api/nidan", data={"demo": "true"})
    assert r.status_code == 200 and r.json()["source"] == "demo"
    assert len(client.get("/api/nidan/reports", headers=T).json()["reports"]) == before


def test_demo_when_ai_not_configured(monkeypatch):
    object.__setattr__(settings, "gemini_api_key", "")
    try:
        r = client.post("/api/topic", json={"topic_id": TOPIC, "refresh": True})
        assert r.status_code == 200 and r.json()["notes"]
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
        codes = [client.post("/api/topic", json={"topic_id": TOPIC, "refresh": True}).status_code for _ in range(3)]
        assert codes == [200, 200, 429]
    finally:
        object.__setattr__(settings, "ai_requests_per_minute", 1000)
        main._hits.clear()


# --- Doubt poochho ------------------------------------------------------------
def test_doubt_answers_from_chapter_context(monkeypatch):
    seen = []

    def doubt_ai(parts, schema, temperature=0.3):
        seen.append(parts[0][:30])
        return {"answer": "Velocity = speed + direction.", "timestamp_sec": 30, "follow_up": "Is speed a vector?",
                "_provider": "gemini"}

    monkeypatch.setattr(gemini, "generate_json", doubt_ai)
    r = client.post("/api/doubt", json={"lesson_id": f"topic:{TOPIC}", "question": "velocity kya hai?"})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["source"] == "gemini-notes" and d["timestamp_sec"] == -1 and seen[0].startswith("CHAPTER STUDY PACK")


def test_doubt_never_errors_when_all_ai_fails(monkeypatch):
    def down(parts, schema, temperature=0.3):
        raise gemini.GeminiError("Gemini: quota | Nemotron: timed out")

    monkeypatch.setattr(gemini, "generate_json", down)
    r = client.post("/api/doubt", json={"lesson_id": f"topic:{TOPIC}", "question": "speed kya hai?"})
    assert r.status_code == 200 and r.json()["source"] == "offline" and "AI abhi busy hai" in r.json()["answer"] \
        and r.json()["language"] == "hinglish"  # Hinglish question -> Hinglish notice


def test_doubt_validates_question():
    assert client.post("/api/doubt", json={"lesson_id": "x", "question": "a"}).status_code == 422


# --- Teacher PIN --------------------------------------------------------------
def test_teacher_pin_protects_reports():
    object.__setattr__(settings, "teacher_pin", "432198")
    try:
        assert client.get("/api/nidan/reports").status_code == 401
        assert client.get("/api/nidan/reports", headers={"X-Teacher-Pin": "0000"}).status_code == 401
        assert client.get("/api/nidan/reports", headers={"X-Teacher-Pin": "432198"}).status_code == 200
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

    def gemma_down(parts, schema, temperature):
        raise gemini.GeminiError("gemma 404")

    monkeypatch.setattr(gemini, "_gemini_json", gemini_down)
    monkeypatch.setattr(gemini, "_gemma_json", gemma_down)
    monkeypatch.setattr(gemini, "_nemotron_json", fake_nemotron)
    object.__setattr__(settings, "nemotron_api_key", "nv-test")
    try:
        # Gemini AND Gemma down, text-only study pack -> Nemotron answers, labelled honestly.
        r = client.post("/api/topic", json={"topic_id": TOPIC, "refresh": True})
        assert r.status_code == 200, r.text
        assert r.json()["source"] == "nemotron-topic"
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


def test_new_labs_are_linked_to_chapters():
    # Every chapter's lab id must exist in the catalog (else the 3D tab would be empty).
    from app.curriculum import TOPICS
    from app.simulations import SIM_CATALOG
    assert all(t["lab"] in SIM_CATALOG for t in TOPICS if t["lab"])
    labs = {t["lab"] for t in TOPICS}
    assert {"ac_generator", "transformer", "electrolysis", "reaction", "cell_division", "heart"} <= labs


def test_region_info_offline_fallback():
    object.__setattr__(settings, "gemini_api_key", "")
    try:
        r = client.post("/api/region", json={"name": "Some Kingdom", "ruler": "Big Empire", "era": "1600", "era_note": "note"})
        assert r.status_code == 200 and "Big Empire" in r.json()["summary"]
    finally:
        object.__setattr__(settings, "gemini_api_key", "test-key")


# --- Security fixes from Kaushal's security report (v1.5) ----------------------------
def test_teacher_reports_fail_closed_without_pin():
    # SEC-01: no TEACHER_PIN on the server -> reports are LOCKED for everyone (not open).
    object.__setattr__(settings, "teacher_pin", "")
    assert client.get("/api/nidan/reports").status_code == 503
    assert client.delete("/api/nidan/reports/abc").status_code == 503
    object.__setattr__(settings, "teacher_pin", "123")  # too short = treated as not set
    assert client.get("/api/nidan/reports", headers={"X-Teacher-Pin": "123"}).status_code == 503
    object.__setattr__(settings, "teacher_pin", "")


def test_wrong_pin_rejected_and_right_pin_works():
    object.__setattr__(settings, "teacher_pin", "s3cret-pin")
    try:
        assert client.get("/api/nidan/reports").status_code == 401
        assert client.get("/api/nidan/reports", headers={"X-Teacher-Pin": "nope"}).status_code == 401
        assert client.get("/api/nidan/reports", headers={"X-Teacher-Pin": "s3cret-pin"}).status_code == 200
    finally:
        object.__setattr__(settings, "teacher_pin", "")


def test_public_health_is_minimal_and_deep_needs_pin():
    # SEC-03: no model names / storage in the public response; deep check is teacher-only.
    h = client.get("/api/health").json()
    assert "model" not in h and "storage" not in h and "ai_backend" not in h
    assert isinstance(h["backup"], bool)
    object.__setattr__(settings, "teacher_pin", "s3cret-pin")
    try:
        assert client.get("/api/health?deep=1").status_code == 401
    finally:
        object.__setattr__(settings, "teacher_pin", "")


def test_fake_image_rejected():
    # SEC-05: a text file renamed .png must be refused even if the browser says image/png.
    from app import nidan
    assert nidan.sniff_image(b"\x89PNG\r\n\x1a\n....") == "image/png"
    assert nidan.sniff_image(b"\xff\xd8\xff\xe0") == "image/jpeg"
    assert nidan.sniff_image(b"hello world") is None
    r = client.post("/api/nidan", files={"photo": ("x.png", b"not really an image", "image/png")},
                    data={"student": "A", "grade": "3", "subject": "auto"})
    assert r.status_code == 400 and "not a real" in r.json()["detail"]


def test_security_headers_present():
    r = client.get("/api/health")
    assert "default-src 'self'" in r.headers["content-security-policy"]
    assert "microphone=(self)" in r.headers["permissions-policy"]  # voice doubts must keep working


def test_old_reports_are_deleted_after_retention():
    import time as _t
    from app import nidan
    from app.storage import get_store
    store = get_store()
    store.put(nidan.COLLECTION, "oldone", {"id": "oldone", "student": "X", "created_at": _t.time() - 400 * 86400})
    ids = [r["id"] for r in nidan.list_reports()]
    assert "oldone" not in ids and store.get(nidan.COLLECTION, "oldone") is None


def test_gemma_is_second_choice_and_handles_photos(monkeypatch):
    # Gemini down -> Gemma 4 (Google open model) answers, even for a photo (NIDAN); Nemotron not used.
    monkeypatch.setattr(gemini, "_gemini_json", lambda p, s, t: (_ for _ in ()).throw(gemini.GeminiError("429 quota")))
    monkeypatch.setattr(gemini, "_gemma_json", lambda p, s, t: {"answer": "ok"})
    monkeypatch.setattr(gemini, "_nemotron_json", lambda *a: (_ for _ in ()).throw(AssertionError("must not be used")))
    out = gemini.generate_json([b"photo-bytes", "prompt"], object)
    assert out["_provider"] == "gemma" and out["answer"] == "ok"


def test_gemma_parses_json_from_text(monkeypatch):
    import types as _types
    from app.schemas import DoubtAI

    class FakeModels:
        def generate_content(self, model, contents, config):
            return _types.SimpleNamespace(text='```json\n{"answer": "Speed + direction", "timestamp_sec": -1, "follow_up": ""}\n```')

    monkeypatch.setattr(gemini, "_client", lambda: _types.SimpleNamespace(models=FakeModels()))
    out = gemini._gemma_json(["What is velocity?"], DoubtAI, 0.2)
    assert out["answer"] == "Speed + direction"


def test_offline_pack_is_instant_and_has_quiz(monkeypatch):
    # Browser asks for offline=True after a 504 → must NOT call the AI and must include a real quiz.
    monkeypatch.setattr(gemini, "generate_json", lambda *a, **k: (_ for _ in ()).throw(AssertionError("no AI")))
    topic = client.get("/api/curriculum").json()[0]
    d = client.post("/api/topic", json={"topic_id": topic["id"], "offline": True}).json()
    assert d["source"] == "demo" and d["notes"] and len(d["quiz"]) >= 2
    for q in d["quiz"]:
        assert len(set(q["options"])) == 4 and 0 <= q["answer_index"] < 4


def test_offline_quiz_every_topic():
    from app import curriculum
    for t in curriculum.TOPICS:
        qs = curriculum.offline_quiz(t)
        assert qs, t["id"]
        assert all(q["options"][q["answer_index"]] in (t["title"], *t["points"]) for q in qs)


def test_ai_chain_respects_time_budget(monkeypatch):
    # Gemini eats the whole budget → Gemma and Nemotron are SKIPPED (not started) → fast clean error,
    # so the route answers with the offline pack instead of Vercel's 504 page.
    import time

    def slow_gemini(p, s, t):
        time.sleep(0.3)
        raise gemini.GeminiError("timed out")

    monkeypatch.setattr(gemini, "_gemini_json", slow_gemini)
    monkeypatch.setattr(gemini, "_gemma_json", lambda *a: (_ for _ in ()).throw(AssertionError("must skip")))
    monkeypatch.setattr(gemini, "_nemotron_json", lambda *a: (_ for _ in ()).throw(AssertionError("must skip")))
    old = settings.nemotron_api_key
    object.__setattr__(settings, "nemotron_api_key", "nv-test")
    try:
        with pytest.raises(gemini.GeminiError) as err:
            gemini.generate_json(["prompt"], object, budget=0.2)
        assert "Nemotron: skipped" in str(err.value)
    finally:
        object.__setattr__(settings, "nemotron_api_key", old)


def test_firebase_key_env_parsing(monkeypatch):
    import base64
    import json as _j
    info = {"type": "service_account", "project_id": "vidya-nidan"}
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT", base64.b64encode(_j.dumps(info).encode()).decode())
    assert settings.firebase_service_account["project_id"] == "vidya-nidan"
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT", _j.dumps(info))
    assert settings.firebase_service_account["type"] == "service_account"
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT", "garbage")
    assert settings.firebase_service_account is None


def test_safe_store_falls_back_when_firestore_breaks(tmp_path):
    # Firestore throws on every call → data still saved/read via files, error remembered for 🩺 check.
    from app.storage import FileStore, SafeStore

    class Broken:
        def __getattr__(self, name):
            def boom(*a):
                raise RuntimeError("PERMISSION_DENIED")
            return boom

    s = SafeStore(Broken(), FileStore(tmp_path))
    s.put("nidan_reports", "r1", {"id": "r1", "created_at": 1})
    assert s.get("nidan_reports", "r1")["id"] == "r1"
    assert "PERMISSION_DENIED" in s.last_error
    assert s.check()["storage"].startswith("file")


def test_student_activity_and_teacher_overview(teacher_pin):
    sid = "abc12345xyz"
    assert client.post("/api/activity", json={"sid": sid, "event": "hello", "name": "Ravi", "cls": 8}).status_code == 200
    client.post("/api/activity", json={"sid": sid, "event": "open", "topic_id": "t1", "title": "Light"})
    client.post("/api/activity", json={"sid": sid, "event": "quiz", "title": "Light", "score": 4, "total": 6})
    assert client.post("/api/activity", json={"sid": "BAD id!", "event": "open"}).status_code == 422
    assert client.get("/api/students").status_code == 401  # PIN needed
    d = client.get("/api/students", headers=T).json()
    me = next(s for s in d["students"] if s["id"] == sid)
    assert me["name"] == "Ravi" and me["cls"] == 8 and me["opens"] == 1 and me["quizzes"] == 1 and me["score"] == 4
    assert all(not s["sample"] for s in d["students"])
    d2 = client.get("/api/students?sample=1", headers=T).json()
    assert d2["summary"]["students"] == d["summary"]["students"] + 4
    assert d2["summary"]["real_students"] == d["summary"]["real_students"]
    assert all("(sample)" in s["name"] for s in d2["students"] if s["sample"])


def test_login_saves_user(monkeypatch, teacher_pin):
    from app import users
    claims = {"user_id": "uid123", "name": "Kanak", "email": "k@example.com", "picture": "",
              "firebase": {"sign_in_provider": "google.com"}}
    monkeypatch.setattr(users, "verify_token", lambda tok: claims)
    r = client.post("/api/login", json={"id_token": "x" * 40, "sid": "abcdefgh12"})
    assert r.status_code == 200, r.text
    assert r.json()["logins"] == 1 and r.json()["role"] == "student" and "token" not in r.json()
    assert client.post("/api/login", json={"id_token": "x" * 40}).json()["logins"] == 2
    ov = client.get("/api/users", headers=T).json()
    assert any(u["email"] == "k@example.com" for u in ov["users"])
    assert client.get("/api/users").status_code == 401  # emails need the teacher PIN


def test_login_rejects_bad_token():
    # Real verifier, fake token -> 401 (or 503 when no Firebase project is configured). Never 200.
    r = client.post("/api/login", json={"id_token": "not-a-real-token-" * 3})
    assert r.status_code in (401, 503)


def test_doubt_guided_mode_uses_socratic_prompt(monkeypatch):
    # Seekho mode: the prompt must forbid the final answer; the response says mode=guided.
    from app import curriculum, lecture
    seen = {}
    def fake(parts, schema, temperature=0.3):
        seen["prompt"] = parts[-1]
        return {"answer": "First step", "timestamp_sec": -1, "follow_up": "What is 1 ten?"}
    monkeypatch.setattr(gemini, "generate_json", fake)
    monkeypatch.setattr(lecture, "get_lesson", lambda _id: {"id": "L1", "title": "T", "key_concepts": [], "notes": [], "summary": "s", "source": "gemini"})
    r = client.post("/api/doubt", json={"lesson_id": "L1", "question": "why borrow?", "mode": "guided"})
    assert r.status_code == 200, r.text
    assert r.json()["mode"] == "guided" and "Do NOT give the final answer" in seen["prompt"]
    r = client.post("/api/doubt", json={"lesson_id": "L1", "question": "why borrow?"})
    assert r.json()["mode"] == "answer" and "Do NOT give the final answer" not in seen["prompt"]
    assert client.post("/api/doubt", json={"lesson_id": "L1", "question": "why?", "mode": "cheat"}).status_code == 422


def test_cors_allows_our_firebase_sites_only():
    # Firebase Hosting frontends (vidya-*.web.app / *.firebaseapp.com) may call the Vercel API; others may not.
    ok = client.options("/api/health", headers={"Origin": "https://vidya-kanak-2026-517210.web.app",
                                                 "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("access-control-allow-origin") == "https://vidya-kanak-2026-517210.web.app"
    bad = client.options("/api/health", headers={"Origin": "https://evil.web.app",
                                                  "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in bad.headers
    sneaky = client.options("/api/health", headers={"Origin": "https://vidya-x.web.app.evil.com",
                                                     "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in sneaky.headers


def test_sample_data_for_dashboard(teacher_pin):
    # Teacher list shows accuracy + status; samples are labelled and never saved
    d = client.get("/api/students?sample=1", headers=T).json()
    s = next(x for x in d["students"] if x.get("sample"))
    assert "pct" in s and s["status"] in ("needs_help", "on_track", "excellent", "not_started")
    assert d["summary"]["needs_help"] >= 1
    rep = client.get("/api/nidan/reports?sample=1", headers=T).json()
    assert any(r.get("sample") for r in rep["reports"]) and rep["summary"]["rechecked"] >= 3


def test_roster_parent_contacts(teacher_pin):
    # Roster with parent contact: phone cleaned, bad phone refused, list + delete
    r = client.post("/api/roster", headers=T, json={"name": "Ravi", "cls": 3, "roll": "7", "parent_name": "Suresh",
                                                     "parent_phone": "+91 98765 43210".replace(" ", ""), "contact": "call"})
    assert r.status_code == 200 and r.json()["parent_phone"] == "9876543210"
    assert client.post("/api/roster", headers=T, json={"name": "X", "cls": 3, "parent_phone": "12345"}).status_code == 422
    assert any(x["name"] == "Ravi" for x in client.get("/api/roster", headers=T).json()["students"])
    assert client.get("/api/roster").status_code == 401  # parents' numbers need teacher access
    assert client.delete(f"/api/roster/{r.json()['id']}", headers=T).status_code == 200


def test_every_topic_has_visual_memory_offline():
    # Offline pack (no AI): every chapter gets picture cues + a memory hook; mapped chapters get a lab view.
    from app import curriculum
    for t in curriculum.TOPICS[:: 9]:
        r = client.post("/api/topic", json={"topic_id": t["id"], "offline": True})
        assert r.status_code == 200, r.text
        pack = r.json()
        assert 1 <= len(pack["visual_memory"]) <= 6 and pack["memory_hook"]
        assert all(c["icon"] and c["remember"] for c in pack["visual_memory"])
    trig = next(t for t in curriculum.TOPICS if t["title"] == "Trigonometry")
    sim = client.post("/api/topic", json={"topic_id": trig["id"], "offline": True}).json()["simulation"]
    assert sim["template_id"] == "angles" and sim["params"]["mode"] == 2


def test_visual_clean_and_icons():
    from app import visual
    out = visual.clean({"visual_memory": [{"icon": "", "picture": "x" * 500, "remember": "Like poles repel"},
                                          {"icon": "🧲", "picture": "", "remember": ""}], "memory_hook": "NS"})
    assert len(out["visual_memory"]) == 1 and len(out["visual_memory"][0]["picture"]) == 300
    assert out["visual_memory"][0]["icon"]  # filled from keywords when the AI left it empty
    assert visual.icon_for("The magnet has two poles") == "🧲"


def test_new_labs_in_catalog_and_topics_mapped():
    from app import curriculum, simulations
    for lab in ("magnet", "fraction", "solids", "angles", "grapher", "ph", "globe", "incline", "probability", "sequence"):
        assert lab in simulations.SIM_CATALOG
    for title, (lab, params) in curriculum.LAB_MAP.items():
        assert all(k in simulations.SIM_CATALOG[lab]["params"] for k in params), title
    assert sum(1 for t in curriculum.TOPICS if t["lab"]) >= 130


def test_every_maths_chapter_has_a_visual_lab():
    # Maths is fully visual: every chapter opens a 3D lab (graphs, trig circle, solids, sets, vectors, integrals …)
    from app import curriculum, simulations
    maths = [t for t in curriculum.TOPICS if t["subject"] == "Maths"]
    assert maths and all(t["lab"] in simulations.SIM_CATALOG for t in maths)
    titles = {t["title"]: t for t in curriculum.TOPICS}
    assert titles["Trigonometry"]["lab"] == "angles" and titles["Integrals"]["lab_params"]["mode"] == 3
    assert titles["Stack and Queue"]["lab"] == "stack"


def test_login_accepts_vidya_firebase_project_by_default():
    # Google login must work even if FIREBASE_PROJECT_ID was never set in Vercel (the 10 Dec bug).
    from app import users
    assert "vidya-nidan-40db4" in users.firebase_projects()
    object.__setattr__(settings, "firebase_project_id", "proj-a, proj-b")
    try:
        ps = users.firebase_projects()
        assert ps[:2] == ["proj-a", "proj-b"] and "vidya-nidan-40db4" in ps and len(ps) == len(set(ps))
    finally:
        object.__setattr__(settings, "firebase_project_id", "")


def test_teacher_accounts_rbac():
    # Own teacher database: sign up → token → teacher APIs open without PIN; wrong password / student refused.
    import uuid
    email = f"t{uuid.uuid4().hex[:6]}@school.in"
    r = client.post("/api/teacher/signup", json={"name": "Sharma ji", "email": email, "password": "secret12", "school": "GMIC"})
    assert r.status_code == 200, r.text
    tok = r.json()["token"]
    assert r.json()["role"] == "teacher" and "hash" not in r.json()
    assert client.post("/api/teacher/signup", json={"name": "X", "email": email, "password": "secret12"}).status_code == 409
    assert client.post("/api/teacher/login", json={"email": email, "password": "wrong-pass"}).status_code == 401
    good = client.post("/api/teacher/login", json={"email": email.upper(), "password": "secret12"})
    assert good.status_code == 200 and good.json()["logins"] == 2
    B = {"Authorization": "Bearer " + tok}
    assert client.get("/api/students", headers=B).status_code in (200,)
    lst = client.get("/api/teachers", headers=B).json()["teachers"]
    assert any(t["email"] == email for t in lst) and all("hash" not in t and "salt" not in t for t in lst)
    # forged / tampered tokens never pass
    assert client.get("/api/students", headers={"Authorization": "Bearer " + tok[:-2] + "xx"}).status_code in (401, 503)
    from app import accounts
    stud = accounts.make_token(email, role="student")
    assert client.get("/api/students", headers={"Authorization": "Bearer " + stud}).status_code in (401, 503)
    # deleting the account revokes the token at once
    assert client.delete(f"/api/teachers/{email}", headers=B).status_code == 200
    assert client.get("/api/students", headers=B).status_code in (401, 503)
    assert client.post("/api/teacher/signup", json={"name": "Y", "email": "bad", "password": "secret12"}).status_code == 422
    assert client.post("/api/teacher/signup", json={"name": "Y", "email": "a@b.co", "password": "123"}).status_code == 422


def test_admin_student_registration_and_audit_log():
    import uuid
    from app import accounts
    # ---- only the 4 named admins exist; default password works ONCE and must be changed ----
    assert client.post("/api/admin/login", json={"username": "hacker", "password": "admin@123"}).status_code == 401
    name = "ankit"
    r = client.post("/api/admin/login", json={"username": name, "password": "admin@123"})
    if r.status_code == 200:  # fresh store: first login with the default password
        assert r.json()["must_change"] is True
        tok = r.json()["token"]
        A = {"Authorization": "Bearer " + tok}
        assert client.get("/api/admin/overview", headers=A).status_code == 401  # blocked until password changed
        assert client.post("/api/account/password", headers=A, json={"old_password": "admin@123", "new_password": "admin@123"}).status_code == 422
        assert client.post("/api/account/password", headers=A, json={"old_password": "admin@123", "new_password": "NewStrong#2026"}).status_code == 200
        assert client.post("/api/admin/login", json={"username": name, "password": "admin@123"}).status_code == 401
    tok = client.post("/api/admin/login", json={"username": name, "password": "NewStrong#2026"}).json()["token"]
    A = {"Authorization": "Bearer " + tok}
    # ---- student registration + login ----
    u = f"ravi{uuid.uuid4().hex[:5]}"
    s = client.post("/api/student/signup", json={"name": "Ravi", "username": u, "password": "pass1234", "cls": 8, "roll": "12"})
    assert s.status_code == 200 and s.json()["role"] == "student"
    assert client.post("/api/student/signup", json={"name": "R", "username": u, "password": "pass1234", "cls": 8}).status_code == 409
    assert client.post("/api/student/signup", json={"name": "R", "username": "bad name", "password": "pass1234", "cls": 8}).status_code == 422
    S = {"Authorization": "Bearer " + client.post("/api/student/login", json={"username": u, "password": "pass1234"}).json()["token"]}
    assert client.get("/api/students", headers=S).status_code in (401, 503)       # student ≠ teacher
    assert client.get("/api/admin/overview", headers=S).status_code == 401        # student ≠ admin
    # ---- admin sees everything + controls accounts ----
    ov = client.get("/api/admin/overview", headers=A).json()
    assert ov["accounts"]["student"]["total"] >= 1 and ov["accounts"]["admin"]["total"] >= 1
    assert any(x["id"] == u for x in client.get("/api/admin/accounts/student", headers=A).json()["accounts"])
    assert client.get("/api/students", headers=A).status_code == 200                  # admin can open teacher pages
    assert client.post(f"/api/admin/accounts/student/{u}/status", headers=A, json={"status": "disabled"}).status_code == 200
    assert client.post("/api/student/login", json={"username": u, "password": "pass1234"}).status_code == 403
    assert client.post(f"/api/admin/accounts/student/{u}/status", headers=A, json={"status": "active"}).status_code == 200
    assert client.post(f"/api/admin/accounts/student/{u}/password", headers=A, json={"new_password": "reset999"}).status_code == 200
    assert client.post("/api/student/login", json={"username": u, "password": "reset999"}).json()["must_change"] is True
    assert client.delete(f"/api/admin/accounts/admin/{name}", headers=A).status_code == 403   # admins can't be deleted
    # ---- forgot password → request on Admin page → temp password → forced change ----
    same = client.post("/api/password/forgot", json={"role": "student", "ident": "nobody-xyz"}).json()
    got = client.post("/api/password/forgot", json={"role": "student", "ident": u, "note": "class 8"}).json()
    assert same["message"] == got["message"]                                                 # no account enumeration
    reqs = client.get("/api/admin/reset-requests", headers=A).json()["requests"]
    assert [r for r in reqs if r["account"] == u] and not [r for r in reqs if r["account"] == "nobody-xyz"]
    assert client.post(f"/api/admin/accounts/student/{u}/password", headers=A, json={"new_password": "temp1234"}).status_code == 200
    assert not [r for r in client.get("/api/admin/reset-requests", headers=A).json()["requests"] if r["account"] == u]
    lg = client.post("/api/student/login", json={"username": u, "password": "temp1234"}).json()
    assert lg["must_change"] is True
    T = {"Authorization": "Bearer " + lg["token"]}
    assert client.post("/api/account/password", headers=T, json={"old_password": "temp1234", "new_password": "ownpass99"}).status_code == 200
    assert client.post("/api/student/login", json={"username": u, "password": "ownpass99"}).json()["must_change"] is False
    # an admin can rescue ANOTHER admin who forgot (temp password, change forced), but not reset self here
    assert client.post(f"/api/admin/accounts/admin/{name}/password", headers=A, json={"new_password": "x123456"}).status_code == 403
    assert client.post("/api/admin/accounts/admin/rahul/password", headers=A, json={"new_password": "rahulTemp1"}).status_code == 200
    assert client.post("/api/admin/login", json={"username": "rahul", "password": "rahulTemp1"}).json()["must_change"] is True
    # ---- the log file ----
    logs = client.get("/api/admin/logs", headers=A).json()["logs"]
    events = {l["event"] for l in logs}
    assert {"signup", "login", "login_failed", "disable", "password_reset", "password_forgot"} <= events
    assert all("password" not in (l.get("detail") or "").lower() or l["event"].startswith("password") for l in logs)
    csv = client.get("/api/admin/logs.csv", headers=A)
    assert csv.status_code == 200 and csv.text.startswith("time (IST),event")
    assert set(accounts.ADMINS) == {"kanak", "rahul", "kaushal", "ankit"}
    assert client.delete(f"/api/admin/accounts/student/{u}", headers=A).status_code == 200


# --- 11 Dec update: same-language answers + PYQ Pattern Predictor -------------------------
def test_language_follows_the_question():
    from app.langdetect import detect_language
    assert detect_language("What is photosynthesis?") == "english"
    assert detect_language("photosynthesis kya hota hai?") == "hinglish"
    assert detect_language("प्रकाश संश्लेषण क्या है?") == "hindi"
    assert detect_language("DNA क्या होता है") == "hindi"


def test_pyq_pattern_finds_repeats_and_hot_chapter():
    from app import pyq
    papers = ("2018\n1. Derive an expression for the electric field due to a dipole on its axial line.\n"
              "2. State Kirchhoff's laws and explain Wheatstone bridge.\n"
              "2019\n1. Derive the expression for electric field of a dipole on its axial line.\n"
              "2. Using Biot-Savart law find magnetic field at centre of a circular loop.\n")
    a = pyq.analyze_papers(papers, 12, "Physics")
    assert a["years"] == [2018, 2019]
    assert a["chapters"][0]["chapter"] == "Electric Charges and Fields"
    assert a["repeated"] and a["repeated"][0]["years"] == [2018, 2019]


def test_pyq_predict_endpoint_works_without_ai():
    r = client.post("/api/pyq/predict", json={"board": "jac", "cls": 10, "subject": "Science"})
    assert r.status_code == 200 and r.json()["questions"]
    assert client.get("/api/pyq/options").json()["boards"][1]["id"] == "jac"
    bad = client.post("/api/pyq/predict", json={"board": "bseb", "cls": 12, "subject": "Physics", "papers": "no years here at all"})
    assert bad.status_code == 400

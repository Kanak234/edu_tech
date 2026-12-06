# PRD: VIDYA (Smart Education)

> **Update 6 Dec 2026:** the YouTube "Lecture Lens" feature was removed (Gemini could not open videos; captions blocked on the server). Sections about pasting a YouTube link, video timestamps or the video player are historical. Current product: Class 6–12 chapter study packs, voice doubts, 3D labs, Time Map, NIDAN.


## 1. Overview
VIDYA turns passive YouTube learning into active learning, and gives teachers an AI diagnosis of children's worksheet mistakes (NIDAN). Built for the Google Elite Hackathon 2026 final (11 Dec 2026, SGSU Bhopal). Judging weights: Functionality 40%, UX 20%, Technical complexity 20%, Innovation 10%, Pitch 10%, plus a bonus for Google Cloud use.

## 2. Problem
1. Students watch long lectures without notes or self-testing, so retention is low. Abstract concepts can't be "played with".
2. Foundational-literacy/numeracy teachers see *that* a child is wrong but not *why*, so remediation is generic.

## 3. Users
- **Student** (Class 9 – college) on a phone or laptop, often on slow mobile data, studying from YouTube channels (e.g. Gate Smashers).
- **Teacher** (Class 1–5) with 30–40 children who photographs worksheets with a phone.

## 4. Goals / non-goals
**Goals:** a study pack from one link in under ~60 s; a quiz loop linked to video timestamps; 14 working 3D simulations (Class 6–12: physics, chemistry, biology, astronomy, CS); a NIDAN diagnosis with a pattern and practice; a class heatmap; a live deploy on Cloud Run; demo mode for failures.
**Non-goals (future scope):** login/accounts, live voice tutor, WhatsApp bot, teacher-recorded classes, AI-generated custom simulation code, offline LLM.

## 5. Features & exact behaviour
| # | Feature | Behaviour | Acceptance criteria |
|---|---|---|---|
| F1 | Analyse lecture | Paste link + language (English/Hinglish/Hindi) → POST `/api/lecture` | Non-YouTube link gives an inline error. Valid link gives the lesson page. Same link again is served from cache (`cached: true`). |
| F2 | Notes | 4–10 sections with a ▶ time chip | Clicking a chip reloads the player at that second. Copy and Print work. |
| F3 | Quiz | 6 MCQs, submit when all are answered | Score shown. Wrong answers show the explanation and "Rewatch at mm:ss". Attempt saved to progress. |
| F4 | Mind map | Radial SVG + outline toggle | Long labels are truncated with a tooltip. No overlap for ≤6 branches. |
| F5 | 3D Lab | Gemini-picked template + values | Sliders clamp to catalog ranges. Pause/Restart/"Lecture values" work. Live values update 4×/s. Any of the 14 templates can be chosen, grouped by subject with class levels. The /lab page has subject tabs. |
| F6 | NIDAN | Photo + first name/roll + class + type | JPG/PNG/WEBP ≤ 8 MB (shrunk to ≤1600 px in the browser). Report shows score, patterns (recounted on the server), table, 5 practice questions, tip and parent message. |
| F7 | Dashboard | Heatmap + reports | Columns sorted by frequency. A report can be expanded and deleted. |
| F8 | Progress | Local history | Weak concepts sorted by wrong count. History can be cleared. |
| F9 | Demo mode | No AI or `FORCE_DEMO` | A sample is shown with a visible "Sample data" label. Demo NIDAN reports are not saved. |

| F10 | Tukka detector | Each answer marked Pakka/Tukka | Correct-but-tukka counts as not learnt, goes to revision, and is shown in the score card. |
| F11 | Spaced revision | Wrong + tukka questions enter a Leitner deck (1/3/7/14 days) | "Aaj revise karo" on My Progress shows due cards; right moves a card up a box, wrong resets it to tomorrow. |
| F12 | Doubt poochho | Ask a question about the lecture → POST `/api/doubt` | Answer + "▶ Explained at mm:ss". Falls back to study-pack notes if the video fails. Demo mode answers from key concepts. |
| F13 | Flashcards | Key concepts as flip cards | Flip on tap/Enter. "Didn't know" sends the card to the back of the pile. |
| F14 | Share at second | Copy link `/lesson/<id>?t=<sec>` / WhatsApp | Opening the link starts the video at that second. |
| F15 | Low-data mode | Header toggle | Video loads only on tap, no thumbnails, 3D at 1× pixels without antialiasing. |
| F16 | Teacher PIN | `TEACHER_PIN` env | Dashboard and delete need the PIN (constant-time check). Without the env var the dashboard stays open. |
| F17 | Keyboard quiz | 1–4 / G / Enter | Works without the mouse. |

| F18 | Class 6–12 library | GET `/api/curriculum`, POST `/api/topic` | Class and subject filters plus search. The study pack is AI-generated and cached. If the AI fails, an offline pack is built from key points. "Ask a question" uses `/api/doubt` with `topic:<id>`. |
| F19 | Time Map | `/map?year=` | 18 eras from 3000 BCE to 2010 with an era note. Clicking a region shows its name and ruler. Borders are marked approximate and the data source is attributed. |

## 6. Edge cases
Private/age-restricted/very long video, or no captions → a clear error plus a "Try the sample lesson" link. Gemini returns malformed questions → dropped. Unknown simulation → "explore the lab" message. Unreadable photo → empty items and the reason given. Spam → 12 AI requests/min per IP (429). Network down → friendly fetch error. WebGL unsupported → fallback message.

## 7. Success metrics (to measure, not invented)
- Time from link to study pack (target < 60 s for a 20-min video). Measure 5 videos before the demo.
- NIDAN agreement with teacher marking on a hand-checked test set of worksheets (count matching item verdicts).
- Quiz: % of wrong answers where the student used "Rewatch".

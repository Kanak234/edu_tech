# Team plan, risks and demo script

## Who owns what (everyone can code all parts; ownership = who answers jury questions)
| Member | Owns | Files |
|---|---|---|
| **Kanak** | Gemini prompts, JSON schemas, lecture pipeline, NIDAN logic | `backend/app/lecture.py`, `nidan.py`, `gemini.py`, `schemas.py` |
| **Kaushal** | 3D simulations | `frontend/src/sims/*`, `components/SimCanvas.jsx`, `SimLab.jsx` |
| **Rahul** (captain) | Cloud Run + Firestore deploy, pitch | `Dockerfile`, `deploy.sh`, `storage.py`, `docs/DEPLOY.md` |
| **Ankit** | UI screens, dashboard, PPT, testing | `frontend/src/pages/*`, `styles.css`, `backend/tests/` |

## Timeline to 11 Dec
- **5–6 Dec:** everyone runs it locally. Rahul deploys to Cloud Run. Pick 3 demo videos (one physics, one DSA, one chemistry).
- **7–8 Dec:** test with real lectures and real worksheets. Write down every failure, fix prompts (Kanak), tune simulation values (Kaushal).
- **9 Dec:** measure the metrics (time per video, NIDAN accuracy on a hand-checked test set). Finish the PPT (Ankit).
- **10 Dec:** freeze code, cache the demo videos on the live URL, record the backup video, travel.

## Visualize: 3-minute demo flow
> **Outdated (video feature removed 6 Dec). Use `docs/DEMO.md` for the final demo script + jury Q&A.**
1. Paste a Gate Smashers / physics lecture link → study pack appears (or open the cached one).
2. Notes → click a timestamp → the video jumps.
3. Quiz → answer one wrong on purpose → "Rewatch at mm:ss".
4. 3D Lab → AI-picked simulation with the lecture's values → move a slider → live formula changes.
5. NIDAN → photo of a real worksheet → mistake pattern + practice + Hindi parent message.
6. Teacher dashboard heatmap → "this whole class has a borrowing problem".

## Prepare for the worst
| Risk | Plan |
|---|---|
| Venue Wi-Fi down | Phone hotspot. Cached demo videos load fast. `/lab` works without AI. |
| Gemini quota / error | `FORCE_DEMO=true` (sample data, clearly labelled) + backup screen recording |
| Video can't be analysed live | Use a pre-cached video from "Recently analysed" |
| Laptop battery / charger | Carry chargers + power bank (event mail says so) |
| Jury asks "is the 3D AI-generated?" | Honest answer: Gemini picks the template and values. Templates are hand-built for reliability. |

## Prepare for victory
- Push the final code to GitHub with a clean README and screenshots, and pin the repo.
- Keep the Cloud Run URL live after the event and add it to LinkedIn/resume with real measured numbers.
- Next steps if selected: Firebase Auth for synced progress, voice doubt-solving, WhatsApp parent updates.

## Pitch script (English, "I built this" style)
1. **Problem (20 s):** "Students learn from YouTube but only watch passively, and teachers know a child is wrong but not why."
2. **Lecture Lens:** "We built the lecture pipeline: Gemini watches the video and returns notes, quiz, mind map and a simulation as structured JSON (`lecture.py`, `schemas.py`). Why: one call, no text parsing."
3. **Quiz loop:** "We built the rewatch loop: every question carries the timestamp where it is taught (`QuizView.jsx`). Why: a wrong answer becomes a learning moment."
4. **3D Lab:** "We built 8 simulation templates; Gemini only chooses one and fills values, which we clamp (`sims/`, `simulations.py`). Why: reliable on stage."
5. **NIDAN:** "We built worksheet diagnosis with Gemini Vision; we recount patterns on the server (`nidan.py`). Why: the teacher sees the misconception, not just marks."
6. **Google Cloud:** "Everything runs on Cloud Run with Vertex AI and Firestore, deployed with one script (`deploy.sh`)."
7. **Limitation (honest):** "It needs public videos; the first analysis takes up to a minute (cached after); NIDAN supports, not replaces, the teacher."

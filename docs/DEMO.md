# VIDYA — Final demo kit (Google Elite Hackathon, SGSU Bhopal, 11 Dec 2026)

> Replaces the old demo flow in `TEAM_PLAN.md` (that one still talks about the removed YouTube feature).
> ~9 of the teams picked Smart Education. Most AI-built edu apps will show: a doubt chatbot, a quiz
> generator, notes, a study planner. **Don't pitch a feature list. Pitch one closed loop.**

## Theme (10 Dec): VISUAL MEMORY — "Dekho. Samjho. Yaad rakho."
Every chapter opens on a **picture story** (memory palace: each idea is a picture in a room of your own house),
then the **3D lab** of that chapter (33 labs, 145 of 193 chapters — **all 52 maths chapters**), then notes/quiz. Show: Class 6 "Exploring Magnets" →
Visual memory → 🧠 Test karo (recall from pictures) → "Ise 3D Lab mein chala kar dekho" (field lines, like/unlike poles).
Maths wow: Class 10 "Trigonometry" opens the unit circle (sin = height, cos = shadow); "Quadratic Equations" opens the grapher;
Class 12 "Integrals" shows the area as strips; "Matrices" shows det = area of the stretched square.

## The one line
**"Baaki apps jawab dete hain. VIDYA pehle dhoondhta hai bachcha galti *kyun* kar raha hai, usi galti ko theek karwata hai, aur prove karta hai ki gap bhara — Diagnose → Fix → Verify."**

## 3-minute flow (one speaker, one driver)
| Time | Screen | What to say (short) |
|---|---|---|
| 0:00–0:20 | Home | Problem: "Teacher ko pata hai bachcha galat hai, par *kyun* galat hai nahi pata. 40 bachchon ki class mein har copy dekhna possible nahi." |
| 0:20–1:00 | Teacher → NIDAN → photo of a real worksheet (or **Show a sample diagnosis**) | **Diagnose:** "Gemini Vision har jawab check karta hai aur *pattern* nikalta hai — yahan bachcha har column mein chhota ank bade se ghata raha hai, matlab udhaar (borrowing) samjha hi nahi." |
| 1:00–1:50 | Same report → **Practice shuru karo** → answer the first one wrong on purpose → **Ek bundle kholo** | **Fix:** "Ab isi galti ke liye bane 5 sawal. Galat hua toh hint, aur blocks mein bundle khulta hai — 1 das = 10 ekai. Yahi teacher ka 10-teeli wala tareeka hai, app ke andar." |
| 1:50–2:10 | Result card (Pehle vs Ab bars) | **Verify:** "Pehle 2/5, ab 4/5 — aur kitne bina hint ke sahi kiye, woh bhi. Ye score teacher dashboard mein save hota hai." |
| 2:10–2:35 | Teacher dashboard (PIN) → heatmap + "improved after gap-fix" + Hindi parent message → WhatsApp | "Teacher ek nazar mein dekhta hai poori class ka common gap kya hai, aur parent ko Hindi mein message jaata hai." |
| 2:35–2:50 | Study → any Class 6–12 chapter → 🎤 Hindi doubt; 3D Lab → move a slider | "Class 6–12 ke liye bhi wahi soch: notes, quiz, Hindi voice doubt, 20 3D experiments, offline PWA, data-saver." |
| 2:50–3:00 | Architecture slide | "Gemini + Cloud Run + Firestore + Firebase Hosting. Cost ab tak ₹10 se kam." |

Rehearse once tonight **with a timer**. If it runs long, cut the Study/3D Lab part first — the loop is the story.

## Jury Q&A (answer in 2–3 lines)
- **"ChatGPT se alag kya hai?"** — ChatGPT jawab deta hai. VIDYA bachche ki copy se gap *dhoondhta* hai, usi gap ka practice deta hai, aur before/after se *verify* karta hai; teacher ko poori class ka picture milta hai.
- **"AI galat diagnose kare toh?"** — Server pattern counts khud dobara ginta hai (`nidan.py`), teacher report dekh ke delete kar sakta hai. NIDAN teacher ko support karta hai, replace nahi.
- **"Bachchon ka data?"** — Sirf first name / roll no.; photo store nahi hoti; dashboard Teacher PIN ke bina band (fail-closed); reports auto-delete after retention days.
- **"Gap Fix score fake ho sakta hai?"** — Haan, ye self-practice hai, exam nahi. Isliye hum "bina hint ke sahi" alag dikhate hain — wahi pakki samajh ka signal hai.
- **"Scale kaise?"** — Cloud Run auto-scale, Firestore, PWA offline; Hindi/English UI; Class 1–6 (NIDAN) + 6–12 (Study).
- **"3D AI-generated hai?"** — Imaandaar jawab: templates hand-built hain (stage par reliable), AI topic ke hisaab se chunta aur values bharta hai.
- **"Team mein kisne kya banaya?"** — Har member 1 line mein apna part (see `TEAM_PLAN.md` ownership table).
- **Limitation (khud bolo):** Gap Fix abhi subtraction ke liye blocks dikhata hai; addition/reading mein sirf hints. Progress login ke bina ek hi phone mein rehta hai.

## Worst-case checklist (tonight)
- [ ] Record the full 3-min demo as a screen video (backup if Wi-Fi/AI dies).
- [ ] Sample diagnosis works with no AI at all (`Show a sample diagnosis`) — the full Gap Fix loop works on it too (score just isn't saved, and the screen says so).
- [ ] Do one REAL diagnosis + Gap Fix today so the dashboard shows a real "before → after" row.
- [ ] Open the demo chapters once on the live URL (cached + offline after that).
- [ ] Teacher PIN written on paper; phone hotspot on; chargers + power bank.
- [ ] Both URLs ready: vidya-nidan.vercel.app and the Firebase Hosting URL.

## Prepare for victory
Pin the repo, add real screenshots to README, keep the URL live, and add only **measured** numbers to LinkedIn/resume.

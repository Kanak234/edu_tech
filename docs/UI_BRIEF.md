# UI/UX brief: VIDYA

> **Update 6 Dec 2026:** the YouTube "Lecture Lens" feature was removed (Gemini could not open videos; captions blocked on the server). Sections about pasting a YouTube link, video timestamps or the video player are historical. Current product: Class 6–12 chapter study packs, voice doubts, 3D labs, Time Map, NIDAN.


**Direction:** dark "space lab" theme (deep navy with a violet→cyan gradient accent) so 3D scenes glow and projectors show strong contrast. One accent gradient, Inter + Noto Sans Devanagari (Hindi), and large rounded cards.

**Information architecture:** Header nav: Lecture Lens · 3D Lab · NIDAN · Teacher · My Progress, plus an AI status badge (Gemini connected / Demo mode).

## Screens & flows
1. **Home (Lecture Lens):** hero → link field + language + "Analyze lecture" → rotating progress messages → lesson. Secondary: "Open a sample lesson", feature cards, recently analysed videos (thumbnails).
2. **Lesson:** left column has the sticky video and summary. Right column has tabs: Notes · Quiz · Mind map · 3D Lab · Concepts. Source chip (Gemini · video / captions / Sample data) and ⚡ cached chip.
3. **3D Lab:** canvas (drag to rotate, scroll to zoom) with Pause/Restart/Lecture values and a legend. Side panel has sliders, live values and "Try this" tasks. The template dropdown marks the "(AI pick)".
4. **NIDAN:** large photo drop zone (opens the camera on phones), first name/roll, class, worksheet type → report (score ring, pattern cards, answer table, practice with show/hide answers, teacher tip, parent message with Copy/WhatsApp).
5. **Teacher dashboard:** stats → heatmap → expandable report list with delete.
6. **My Progress:** stats → "Revise these first" bars → recent quizzes.
7. Privacy, Terms, custom 404, consent notice (no cookies; explains localStorage + Gemini).

## States
Loading uses a spinner + message (lesson analysis rotates 5 step messages). Empty states have a CTA (dashboard, progress, recent list hidden). Errors use red alerts with the server's message and a recovery link (sample lesson). Disabled buttons appear while submitting or before all quiz answers are chosen. Success shows the score card / ✓ Copied.

## Responsive & accessibility
Breakpoints at 1000 px (single column) and 640 px (stacked form, horizontally scrolling nav, single-column quiz options). Tap targets ≥ 44 px. Visible focus rings. Labelled inputs. Radio-based quiz (keyboard friendly). Alt text on images. `aria-live` progress. Colour is never the only signal (✓/✗ + text). `prefers-reduced-motion` is respected. Print styles for notes and practice sheets.

// VisualMemory.jsx — the chapter as a PICTURE STORY (the app's theme: Dekho. Samjho. Yaad rakho.)
//
// HOW IT WORKS (memory palace / method of loci):
//   1. Walk: each key idea is a big icon placed in one room of a house you know
//      (Darwaza → Aangan → Rasoi → Padhai ki mez → Chhat → Bagicha), with a vivid picture to imagine.
//   2. Test karo: the facts are hidden; the student looks only at the pictures, tries to recall,
//      taps to check, and marks "Yaad tha ✓" or "Bhool gaya ✗". Score at the end.
//   3. 3D Lab: if the chapter has a lab, one tap opens it — seeing it move fixes the picture in memory.
// WHY: the brain keeps pictures much longer than sentences (picture-superiority effect).
// DATA: lesson.visual_memory = [{icon, picture, remember}], lesson.memory_hook (backend visual.py).
import { useState } from 'react'

const ROOMS = [['🚪', 'Darwaza'], ['🏡', 'Aangan'], ['🍳', 'Rasoi'], ['📚', 'Padhai ki mez'], ['🌙', 'Chhat'], ['🌳', 'Bagicha']]

// Read the story aloud (browser speech; Hindi voice for Hinglish lessons) — for students who learn by ear.
function speak(text, lang) {
  try {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang === 'english' ? 'en-IN' : 'hi-IN'
    u.rate = 0.95
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  } catch { /* no speech support */ }
}

export default function VisualMemory({ lesson, onOpenLab }) {
  const cues = lesson.visual_memory || []
  const [mode, setMode] = useState('walk')    // 'walk' | 'test'
  const [shown, setShown] = useState({})       // test mode: which facts are revealed
  const [marks, setMarks] = useState({})       // test mode: i -> true (remembered) / false

  if (!cues.length) return <p className="muted">Is chapter ki picture story abhi taiyaar nahi hai.</p>

  const story = cues.map((c, i) => `${ROOMS[i % ROOMS.length][1]}: ${c.picture || ''} ${c.remember}`).join('. ')
  const done = Object.keys(marks).length
  const score = Object.values(marks).filter(Boolean).length

  return (
    <div className="vm">
      <div className="vm-head">
        <div>
          <p className="eyebrow">🖼️ Visual memory · memory palace</p>
          <h3>Apne ghar mein ghoomo — har kamre mein ek baat rakhi hai</h3>
          {lesson.memory_hook && <p className="vm-hook">🔑 {lesson.memory_hook}</p>}
        </div>
        <div className="row">
          <div className="seg" role="group" aria-label="Mode">
            <button className={mode === 'walk' ? 'on' : ''} aria-pressed={mode === 'walk'} onClick={() => setMode('walk')}>👀 Dekho</button>
            <button className={mode === 'test' ? 'on' : ''} aria-pressed={mode === 'test'} onClick={() => { setMode('test'); setShown({}); setMarks({}) }}>🧠 Test karo</button>
          </div>
          <button className="btn btn-ghost btn-small" onClick={() => speak(story, lesson.language)}>🔊 Story suno</button>
        </div>
      </div>

      {mode === 'test' && (
        <p className="small muted">Sirf tasveer dekho, baat yaad karo, phir card dabao. Imaandari se tick lagao 🙂</p>
      )}

      <ol className="vm-path">
        {cues.map((c, i) => {
          const [roomIcon, room] = ROOMS[i % ROOMS.length]
          const hidden = mode === 'test' && !shown[i]
          return (
            <li key={i} className={`vm-card ${hidden ? 'hidden' : ''}`}>
              <span className="vm-room">{roomIcon} {i + 1}. {room}</span>
              <button className="vm-icon" aria-label={hidden ? 'Show the fact' : c.remember}
                onClick={() => mode === 'test' && setShown({ ...shown, [i]: true })}>{c.icon}</button>
              {c.picture && <p className="vm-picture">“{c.picture}”</p>}
              {hidden
                ? <button className="btn btn-ghost btn-small" onClick={() => setShown({ ...shown, [i]: true })}>Socho… phir dekho</button>
                : <p className="vm-fact">{c.remember}</p>}
              {mode === 'test' && shown[i] && marks[i] === undefined && (
                <div className="row">
                  <button className="btn btn-small" onClick={() => setMarks({ ...marks, [i]: true })}>Yaad tha ✓</button>
                  <button className="btn btn-ghost btn-small" onClick={() => setMarks({ ...marks, [i]: false })}>Bhool gaya ✗</button>
                </div>
              )}
              {marks[i] !== undefined && <span className={`chip ${marks[i] ? 'chip-ok' : 'chip-bad'}`}>{marks[i] ? 'Yaad tha' : 'Dobara dekho'}</span>}
            </li>
          )
        })}
      </ol>

      {mode === 'test' && done === cues.length && (
        <div className={`alert ${score === cues.length ? 'alert-info' : 'alert-warn'}`}>
          {score}/{cues.length} tasveeron se baat yaad aayi. {score === cues.length ? 'Shabash! Kal phir ek baar ghoom lena.' : 'Jo bhool gaye, unki tasveer ko aur mazedaar socho — aur kal phir test karo.'}
        </div>
      )}

      <div className="row vm-foot">
        {lesson.simulation && onOpenLab && (
          <button className="btn btn-primary" onClick={onOpenLab}>🧪 Ise 3D Lab mein chala kar dekho</button>
        )}
        <span className="muted small">
          {lesson.visual_source === 'ai' ? 'Picture story: AI (Gemini)' : 'Picture story: offline (syllabus key points)'} · Tip: soney se pehle ek baar ghar mein ghoom lo.
        </span>
      </div>
    </div>
  )
}

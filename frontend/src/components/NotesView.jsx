// NotesView.jsx — the chapter notes, section by section.
// "Copy notes" puts plain text on the clipboard so students can paste into their own notes app.
// 🔊 SUNO: reads one section aloud with the browser's own voice (Web Speech API — free, offline on
// most phones, no server). WHY: many Class 6–8 kids read slowly; hearing + reading together helps.
import { useEffect, useState } from 'react'

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

// Hindi pack → Hindi voice if the phone has one; otherwise Indian-English, else any English voice.
function pickVoice(language) {
  const voices = window.speechSynthesis.getVoices()
  const want = language === 'hindi' || language === 'hinglish' ? ['hi-IN', 'en-IN'] : ['en-IN', 'en-GB', 'en-US']
  for (const lang of want) {
    const v = voices.find((x) => x.lang?.replace('_', '-') === lang)
    if (v) return v
  }
  return null
}

export default function NotesView({ notes, language = 'english' }) {
  const [copied, setCopied] = useState(false)
  const [speaking, setSpeaking] = useState(-1) // index of the section being read, -1 = silent

  // Stop talking when the student leaves the tab/page.
  useEffect(() => () => { if (canSpeak) window.speechSynthesis.cancel() }, [])

  const speak = (i) => {
    if (!canSpeak) return
    window.speechSynthesis.cancel()
    if (speaking === i) { setSpeaking(-1); return } // second tap = stop
    const n = notes[i]
    const u = new SpeechSynthesisUtterance(`${n.heading}. ${n.points.join('. ')}`)
    const v = pickVoice(language)
    if (v) { u.voice = v; u.lang = v.lang }
    u.rate = 0.9 // a little slower than normal = easier to follow
    u.onend = () => setSpeaking(-1)
    u.onerror = () => setSpeaking(-1)
    setSpeaking(i)
    window.speechSynthesis.speak(u)
  }

  const copy = async () => {
    const text = notes
      .map((n) => `${n.heading}\n${n.points.map((p) => `• ${p}`).join('\n')}`)
      .join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked — ignore */
    }
  }

  if (!notes?.length) return <p className="muted">No notes were generated for this topic.</p>
  return (
    <div className="notes">
      <div className="row-end">
        <button className="btn btn-ghost" onClick={copy}>{copied ? '✓ Copied' : 'Copy notes'}</button>
        <button className="btn btn-ghost" onClick={() => window.print()}>Print / PDF</button>
      </div>
      {notes.map((n, i) => (
        <article key={i} className="note card">
          <header className="row-between">
            <h3>{n.heading}</h3>
            {canSpeak && (
              <button className="btn btn-ghost btn-small no-print" onClick={() => speak(i)} aria-label={`Read "${n.heading}" aloud`}>
                {speaking === i ? '⏹ Stop' : '🔊 Suno'}
              </button>
            )}
          </header>
          <ul>
            {n.points.map((p, j) => <li key={j}>{p}</li>)}
          </ul>
        </article>
      ))}
    </div>
  )
}

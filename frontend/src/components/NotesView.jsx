// NotesView.jsx — timestamped notes. Each heading's time chip jumps the video there.
// "Copy notes" puts plain text on the clipboard so students can paste into their own notes app.
import { useState } from 'react'
import { fmtTime } from './VideoPlayer.jsx'

export default function NotesView({ notes, onSeek }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    const text = notes
      .map((n) => `${onSeek ? `[${fmtTime(n.timestamp_sec)}] ` : ''}${n.heading}\n${n.points.map((p) => `• ${p}`).join('\n')}`)
      .join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked — ignore */
    }
  }

  if (!notes?.length) return <p className="muted">No notes were generated for this video.</p>
  return (
    <div className="notes">
      <div className="row-end">
        <button className="btn btn-ghost" onClick={copy}>{copied ? '✓ Copied' : 'Copy notes'}</button>
        <button className="btn btn-ghost" onClick={() => window.print()}>Print / PDF</button>
      </div>
      {notes.map((n, i) => (
        <article key={i} className="note card">
          <header>
            {onSeek && (
              <button className="time-chip" onClick={() => onSeek(n.timestamp_sec)} title="Play from here">
                ▶ {fmtTime(n.timestamp_sec)}
              </button>
            )}
            <h3>{n.heading}</h3>
          </header>
          <ul>
            {n.points.map((p, j) => <li key={j}>{p}</li>)}
          </ul>
        </article>
      ))}
    </div>
  )
}

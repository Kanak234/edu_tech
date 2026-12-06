// ShareBar.jsx — share a lesson (optionally at an exact second) in one tap.
// WHY: in India study groups live on WhatsApp. "Copy link at 12:34" lets a friend open
// the SAME lesson with the video already at the confusing part (the ?t= parameter).
import { useState } from 'react'
import { fmtTime } from './VideoPlayer.jsx'

export default function ShareBar({ lesson, atSec }) {
  const [copied, setCopied] = useState(false)
  if (lesson.source === 'demo') return null // sample lessons are not stored on the server

  const base = `${window.location.origin}/lesson/${encodeURIComponent(lesson.id)}`
  const link = atSec > 0 ? `${base}?t=${Math.floor(atSec)}` : base
  const text = `📚 ${lesson.title}\n${lesson.summary?.slice(0, 220) || ''}…\nNotes + quiz + 3D lab: ${link}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard blocked */ }
  }

  return (
    <div className="row share-bar">
      <button className="btn btn-ghost btn-small" onClick={copy}>
        {copied ? '✓ Link copied' : atSec > 0 ? `🔗 Copy link at ${fmtTime(atSec)}` : '🔗 Copy link'}
      </button>
      <a className="btn btn-ghost btn-small" target="_blank" rel="noopener noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}>Share on WhatsApp</a>
    </div>
  )
}

// ShareBar.jsx — share a lesson in one tap.
// WHY: in India study groups live on WhatsApp; a friend opens the SAME notes + quiz from the link.
import { useState } from 'react'

export default function ShareBar({ lesson }) {
  const [copied, setCopied] = useState(false)
  if (lesson.source === 'demo') return null // sample lessons are not stored on the server

  const link = `${window.location.origin}/lesson/${encodeURIComponent(lesson.id)}`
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
        {copied ? '✓ Link copied' : '🔗 Copy link'}
      </button>
      <a className="btn btn-ghost btn-small" target="_blank" rel="noopener noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}>Share on WhatsApp</a>
    </div>
  )
}

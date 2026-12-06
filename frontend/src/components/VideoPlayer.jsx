// VideoPlayer.jsx — embedded YouTube player that can jump to any second.
// WHY changing `src` (not the YouTube IFrame API): no extra script, works everywhere,
// and a jump is just a new URL with ?start=<sec>&autoplay=1.
// youtube-nocookie.com = YouTube's privacy-enhanced mode (no tracking cookies until play).
// LOW-DATA MODE: the heavy YouTube player loads only after the student taps "Load video".
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { isLowData } from '../settings.js'

const VideoPlayer = forwardRef(function VideoPlayer({ videoId, title, initialStart = 0, onSeeked }, ref) {
  const [start, setStart] = useState({ sec: Math.max(0, Math.floor(initialStart)), n: 0, autoplay: initialStart > 0 })
  const [loaded, setLoaded] = useState(() => !isLowData() || initialStart > 0)

  useEffect(() => {
    const onChange = () => setLoaded((l) => l || !isLowData())
    window.addEventListener('vidya:lowdata', onChange)
    return () => window.removeEventListener('vidya:lowdata', onChange)
  }, [])

  // Parent (LessonPage) calls ref.current.seek(sec) when a timestamp is clicked.
  useImperativeHandle(ref, () => ({
    seek: (sec) => {
      const s = Math.max(0, Math.floor(sec))
      setLoaded(true)
      setStart((p) => ({ sec: s, n: p.n + 1, autoplay: true }))
      onSeeked?.(s) // lets the Share button offer "link at this second"
    },
  }))

  if (!loaded) {
    return (
      <button className="video-wrap video-lazy" onClick={() => setLoaded(true)} aria-label={`Load video: ${title}`}>
        <span>▶ Load video</span>
        <small>Low-data mode is on — the video uses data only when you tap.</small>
      </button>
    )
  }

  const src = `https://www.youtube-nocookie.com/embed/${videoId}?start=${start.sec}&rel=0&modestbranding=1${
    start.autoplay ? '&autoplay=1' : ''
  }`

  return (
    <div className="video-wrap">
      <iframe
        key={start.n} // new key -> iframe reloads at the new start time
        src={src}
        title={`YouTube video: ${title}`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        loading="lazy"
      />
    </div>
  )
})

export default VideoPlayer

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

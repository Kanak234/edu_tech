// VideoPlayer.jsx — embedded YouTube player that can jump to any second.
// WHY changing `src` (not the YouTube IFrame API): no extra script, works everywhere,
// and a jump is just a new URL with ?start=<sec>&autoplay=1.
// youtube-nocookie.com = YouTube's privacy-enhanced mode (no tracking cookies until play).
import { forwardRef, useImperativeHandle, useState } from 'react'

const VideoPlayer = forwardRef(function VideoPlayer({ videoId, title }, ref) {
  const [start, setStart] = useState({ sec: 0, n: 0, autoplay: false })

  // Parent (LessonPage) calls ref.current.seek(sec) when a timestamp is clicked.
  useImperativeHandle(ref, () => ({
    seek: (sec) => setStart((s) => ({ sec: Math.max(0, Math.floor(sec)), n: s.n + 1, autoplay: true })),
  }))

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

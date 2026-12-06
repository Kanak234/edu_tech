// VideoPlayer.jsx — embedded YouTube player that can jump to any second WITHOUT reloading.
// HOW: the player is loaded once with enablejsapi=1; a jump sends the official IFrame-API
// "seekTo" command with postMessage, so the video keeps buffering (no flicker, saves data).
// If the player hasn't finished loading yet, we fall back to loading it at ?start=<sec>.
// youtube-nocookie.com = YouTube's privacy-enhanced mode (no tracking cookies until play).
// LOW-DATA MODE: the heavy YouTube player loads only after the student taps "Load video".
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { isLowData } from '../settings.js'

const VideoPlayer = forwardRef(function VideoPlayer({ videoId, title, initialStart = 0, onSeeked }, ref) {
  const [src0] = useState(() => Math.max(0, Math.floor(initialStart))) // start second of the FIRST load
  const [reloadKey, setReloadKey] = useState({ n: 0, sec: src0, autoplay: initialStart > 0 })
  const [loaded, setLoaded] = useState(() => !isLowData() || initialStart > 0)
  const frameRef = useRef(null)
  const readyRef = useRef(false)

  useEffect(() => {
    const onChange = () => setLoaded((l) => l || !isLowData())
    window.addEventListener('vidya:lowdata', onChange)
    return () => window.removeEventListener('vidya:lowdata', onChange)
  }, [])

  const command = (func, args = []) =>
    frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*')

  // Parent (LessonPage) calls ref.current.seek(sec) when a timestamp is clicked.
  useImperativeHandle(ref, () => ({
    seek: (sec) => {
      const s = Math.max(0, Math.floor(sec))
      onSeeked?.(s) // lets the Share button offer "link at this second"
      if (!loaded) {
        setLoaded(true)
        setReloadKey((k) => ({ n: k.n + 1, sec: s, autoplay: true }))
      } else if (readyRef.current) {
        command('seekTo', [s, true]) // smooth jump, no reload
        command('playVideo')
      } else {
        setReloadKey((k) => ({ n: k.n + 1, sec: s, autoplay: true })) // not ready yet → reload at s
      }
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

  const origin = encodeURIComponent(window.location.origin)
  const src = `https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1&origin=${origin}&start=${reloadKey.sec}&rel=0&modestbranding=1${
    reloadKey.autoplay ? '&autoplay=1' : ''
  }`

  return (
    <div className="video-wrap">
      <iframe
        ref={frameRef}
        key={reloadKey.n} // changes only for the rare fallback reload
        src={src}
        title={`YouTube video: ${title}`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        onLoad={() => {
          // Tell the player we want to send commands; after this, seekTo works.
          readyRef.current = true
          frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'vidya' }), '*')
        }}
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

// MicButton.jsx — speak your doubt instead of typing (Hindi or English).
// Uses the browser's built-in Web Speech API (Chrome/Edge on Android & desktop). No audio is
// stored by us. If the browser doesn't support it, the button simply doesn't appear.
// FLOW: tap 🎤 → browser listens → onText(transcript) fills the question box.
import { useRef, useState } from 'react'

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

export default function MicButton({ language = 'english', onText }) {
  const [listening, setListening] = useState(false)
  const recRef = useRef(null)
  if (!Recognition) return null

  const toggle = () => {
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new Recognition()
    rec.lang = language === 'english' ? 'en-IN' : 'hi-IN' // Hinglish speakers are recognised best as hi-IN
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (e) => onText(e.results[0][0].transcript)
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  return (
    <button type="button" className={`btn btn-ghost btn-small mic ${listening ? 'listening' : ''}`} onClick={toggle}
      aria-label={listening ? 'Stop listening' : 'Speak your question'} title="Speak your question">
      {listening ? '⏺' : '🎤'}
    </button>
  )
}

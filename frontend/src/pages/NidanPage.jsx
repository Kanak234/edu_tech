// NidanPage.jsx — NIDAN (= diagnosis) for teachers: photo of a child's worksheet ->
// each answer checked, the MISTAKE PATTERN found, 5 targeted practice questions,
// a classroom tip and a Hindi message for parents.
// FLOW: choose photo -> shrink it in the browser (faster upload on mobile data) ->
// api.diagnose() -> <NidanReport/>; the report is also saved for the Teacher dashboard.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import NidanReport from '../components/NidanReport.jsx'

// Resize big phone photos to max 1600 px JPEG: 6 MB -> ~400 KB, still sharp enough for Gemini.
async function shrinkImage(file, maxSide = 1600) {
  if (!file.type.startsWith('image/')) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85))
    return blob ? new File([blob], 'worksheet.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file // HEIC or unsupported -> send the original
  }
}

export default function NidanPage() {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [student, setStudent] = useState('')
  const [grade, setGrade] = useState('3')
  const [subject, setSubject] = useState('subtraction')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState(null)

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const pick = (e) => {
    const f = e.target.files?.[0]
    setError('')
    if (!f) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) {
      setError('Please choose a JPG, PNG or WEBP photo.')
      return
    }
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  const run = async (demo = false) => {
    setError('')
    if (!demo && !file) {
      setError('Take or choose a photo of the worksheet first.')
      return
    }
    setLoading(true)
    try {
      const photo = demo ? null : await shrinkImage(file)
      setReport(await api.diagnose({ photo, student, grade, subject, demo }))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (report) {
    return (
      <div className="page">
        <div className="row-between">
          <button className="btn btn-ghost" onClick={() => setReport(null)}>← New worksheet</button>
          <Link className="btn btn-ghost" to="/dashboard">Class dashboard →</Link>
        </div>
        <NidanReport report={report} />
      </div>
    )
  }

  return (
    <div className="page nidan">
      <p className="eyebrow">NIDAN · for teachers</p>
      <h1>Find <span className="grad">why</span> a child is making mistakes</h1>
      <p className="lead">
        Photograph a worksheet (subtraction, addition or reading). Gemini checks every answer, finds the mistake
        pattern behind them and gives practice made for that child.
      </p>

      <div className="nidan-grid">
        <form className="card nidan-form" onSubmit={(e) => { e.preventDefault(); run(false) }}>
          <label className="upload">
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={pick} />
            {preview ? <img src={preview} alt="Selected worksheet preview" /> : <span>📷 Take photo / choose image</span>}
          </label>
          <div className="form-row">
            <label>
              Student (first name or roll no.)
              <input value={student} maxLength={40} onChange={(e) => setStudent(e.target.value)} placeholder="e.g. Roll 12" />
            </label>
            <label>
              Grade
              <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                {['1', '2', '3', '4', '5', '6'].map((g) => <option key={g} value={g}>Class {g}</option>)}
              </select>
            </label>
          </div>
          <label>
            Worksheet type
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="subtraction">Subtraction</option>
              <option value="addition">Addition</option>
              <option value="reading_hindi">Hindi reading / dictation</option>
              <option value="reading_english">English reading / spelling</option>
              <option value="auto">Detect automatically</option>
            </select>
          </label>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
            {loading ? 'Diagnosing…' : 'Diagnose worksheet'}
          </button>
          <button type="button" className="link-btn" onClick={() => run(true)} disabled={loading}>
            Show a sample diagnosis
          </button>
          {loading && <div className="progress-steps"><div className="spinner" /> Reading handwriting and finding the pattern…</div>}
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <p className="muted small">Use a first name or roll number only. Photos are sent to Google Gemini for analysis and not stored.</p>
        </form>

        <div className="card how">
          <h3>How NIDAN thinks</h3>
          <ol>
            <li><strong>Reads</strong> the handwriting and every answer.</li>
            <li><strong>Checks</strong> each answer and explains how the child reached it.</li>
            <li><strong>Groups</strong> wrong answers into a pattern (e.g. “subtracts smaller digit from larger”).</li>
            <li><strong>Plans</strong> 5 practice questions for exactly that gap.</li>
            <li><strong>Shares</strong> a classroom tip + a simple Hindi note for parents.</li>
          </ol>
        </div>
      </div>
    </div>
  )
}

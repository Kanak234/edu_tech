// NotFound.jsx — custom 404 page for unknown URLs.
import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="center-card card">
      <h1>404</h1>
      <p className="muted">This page doesn’t exist. Maybe the lesson link is old?</p>
      <Link className="btn btn-primary" to="/">Go to Lecture Lens</Link>
    </div>
  )
}

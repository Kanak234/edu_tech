// LabPage.jsx — all 8 simulations without needing a video (also our offline stage backup).
import SimLab from '../components/SimLab.jsx'

export default function LabPage() {
  return (
    <div className="page">
      <p className="eyebrow">3D Lab</p>
      <h1>Experiment with concepts</h1>
      <p className="lead">Physics, chemistry, astronomy and DSA — move the sliders and watch the numbers change. Drag to rotate, scroll to zoom.</p>
      <SimLab simulation={null} standalone />
    </div>
  )
}

// Legal.jsx — Privacy policy + Terms (launch checklist / India DPDP Act 2023 basics).
// Plain-language and honest about exactly what data goes where.
export function Privacy() {
  return (
    <article className="page legal">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated: December 2026</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>YouTube links</strong> you paste, and the study pack generated from them (title, notes, quiz). Study packs are cached on our server so the same video opens instantly next time. They contain no personal data.</li>
        <li><strong>Worksheet photos (NIDAN)</strong> are sent to Google Gemini for analysis and are <strong>not stored</strong> by us. The resulting report (answers, mistake types, the first name / roll number you typed, class) is stored so the teacher dashboard can show it. Teachers can delete any report.</li>
        <li><strong>Doubts</strong> you type are sent to Google Gemini to get an answer and are not stored by us.</li>
        <li><strong>Quiz progress, revision cards and settings</strong> (low-data mode) are stored only in your browser (localStorage). They never leave your device.</li>
      </ul>
      <h2>What we do not do</h2>
      <ul>
        <li>No accounts, no cookies, no advertising, no tracking or analytics scripts.</li>
        <li>We never sell or share data. Do not enter children's full names, phone numbers or other personal details.</li>
      </ul>
      <h2>Third parties</h2>
      <ul>
        <li><strong>Google Gemini / Google Cloud</strong> — AI analysis and hosting (Cloud Run, Firestore).</li>
        <li><strong>YouTube</strong> — videos are embedded with privacy-enhanced mode (youtube-nocookie.com); YouTube’s own policy applies when you play a video.</li>
        <li><strong>Google Fonts</strong> — font files are loaded from Google’s servers.</li>
        <li><strong>GitHub</strong> — the Time Map loads open historical border data (historical-basemaps, GPL-3.0) from raw.githubusercontent.com.</li>
        <li><strong>NCERT / DIKSHA</strong> — topic cards link to the official free textbooks; we do not copy their content.</li>
      </ul>
      <h2>Your rights</h2>
      <p>Under India’s Digital Personal Data Protection Act 2023 you can ask us to correct or erase your data. Clear your browser data to remove quiz progress; ask the teacher to delete a NIDAN report.</p>
    </article>
  )
}

export function Terms() {
  return (
    <article className="page legal">
      <h1>Terms of use</h1>
      <p className="muted">Last updated: December 2026</p>
      <ul>
        <li>VIDYA is a free educational prototype built for the Google Elite Hackathon 2026. There are no paid plans, so no refunds apply.</li>
        <li>AI-generated notes, quizzes and diagnoses can contain mistakes. Always check important facts with your teacher or textbook. NIDAN supports a teacher’s judgement; it does not replace it.</li>
        <li>Only analyse videos you are allowed to watch. Video content belongs to its creators; VIDYA links to and embeds YouTube videos and does not copy them.</li>
        <li>Do not upload content that is illegal, harmful, or contains personal data of others beyond a first name or roll number.</li>
        <li>Please don’t abuse the service (automated requests are rate-limited).</li>
        <li>These terms are governed by the laws of India.</li>
      </ul>
    </article>
  )
}

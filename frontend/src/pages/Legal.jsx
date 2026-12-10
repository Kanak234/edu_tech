// Legal.jsx — Privacy policy + Terms (launch checklist / India DPDP Act 2023 basics).
// Plain-language and honest about exactly what data goes where.
export function Privacy() {
  return (
    <article className="page legal">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated: December 2026</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Topic study packs</strong> (notes, quiz) generated for a syllabus chapter are cached on our server so they open instantly next time. They contain no personal data.</li>
        <li><strong>Worksheet photos (NIDAN)</strong> are sent to Google Gemini for analysis and are <strong>not stored</strong> by us. The resulting report (answers, mistake types, the first name / roll number you typed, class) is stored so the teacher dashboard can show it. Teachers can delete any report.</li>
        <li><strong>Doubts</strong> you type or speak are sent to Google Gemini (or NVIDIA Nemotron as backup) to get an answer and are not stored by us. Voice is turned into text by your own browser.</li>
        <li><strong>Teacher accounts</strong> — a teacher who creates an account gives a name, email, school name and a password. We store only a secure one-way hash of the password (PBKDF2), never the password itself, plus the last login time, in Google Firestore. Teachers can ask to have their account deleted at any time.</li>
        <li><strong>Student accounts</strong> — a student who registers gives a first name, a username, class, roll number (optional) and a password (stored only as a PBKDF2 hash). "Jaldi shuru" needs no account at all.</li>
        <li><strong>Activity log</strong> — for safety we log sign-ups, logins, failed logins, password changes and admin actions (time, account id, role, and a short one-way hash of the IP address). Passwords, tokens and phone numbers are never logged. Only the VIDYA team admins can see this log.</li>
        <li><strong>Student login</strong> — a student types a first name, class and (optionally) roll number; this is saved with the study activity so the teacher can see progress. You can always choose "Bina account ke shuru karo" instead.</li>
        <li><strong>Login (optional)</strong> — if you sign in with Google or an email link (Firebase Authentication), we save your name, email, profile photo link, and sign-in method in Google Firestore, so your teacher can see who is using VIDYA. You can always continue as a guest instead. Students under 18 should log in only with a parent's or school's permission. Ask your teacher to delete your login record at any time.</li>
        <li><strong>Class list (teachers only)</strong> — a teacher may add students (name, class, roll no, village) and a parent's name and mobile number, so the teacher can call or SMS the parent about the child's progress. Only signed-in teachers can see this list. VIDYA does not send messages itself: SMS, calls and WhatsApp open on the teacher's own phone. Parent numbers are never sent to any AI. The teacher can remove a student at any time.</li>
        <li><strong>Study activity (for your teacher)</strong> — after you tap "OK" on the notice, we save a random device id (no phone, email or login), which chapters you opened, and your quiz scores, in Google Firestore (Mumbai). Your <strong>first name / roll no and class</strong> are saved only if you type them in "Join your class". Only the teacher (with the PIN) can see this. It is deleted automatically after 90 days. Ask your teacher to delete it earlier.</li>
        <li><strong>Settings and practice cards</strong> are stored only in your browser (localStorage).</li>
      </ul>
      <h2>What we do not do</h2>
      <ul>
        <li>No accounts, no cookies, no advertising, no tracking or analytics scripts.</li>
        <li>We never sell or share data. Do not enter children's full names, phone numbers or other personal details.</li>
      </ul>
      <h2>Third parties</h2>
      <ul>
        <li><strong>Google Gemini / Google Cloud</strong> — AI answers and hosting (Cloud Run, Firestore).</li>
        <li><strong>NVIDIA (Nemotron)</strong> — backup AI for text questions when Gemini is busy.</li>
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
        <li>Textbook content belongs to NCERT; VIDYA only links to the official free textbooks and does not copy them.</li>
        <li>Do not upload content that is illegal, harmful, or contains personal data of others beyond a first name or roll number.</li>
        <li>Please don’t abuse the service (automated requests are rate-limited).</li>
        <li>These terms are governed by the laws of India.</li>
      </ul>
    </article>
  )
}

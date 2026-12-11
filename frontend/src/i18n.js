// i18n.js — the English / हिंदी switch for the app's own buttons and menus.
// WHY: many Class 6–12 students study in Hindi medium; English-only buttons were confusing.
// HOW: one small dictionary (no library = no extra download). t('key') returns the text in the
// chosen language, falling back to English if a Hindi line is missing.
// FLOW: header "EN / हिं" button -> setUiLang() -> 'vidya:lang' event -> useUiLang() re-renders pages.
import { useEffect, useState } from 'react'

const KEY = 'vidya.uilang'

const HI = {
  // navigation
  'nav.home': 'होम', 'nav.study': 'पढ़ाई', 'nav.lab': '3D लैब',
  'nav.map': 'नक्शा', 'nav.pyq': 'PYQ प्रेडिक्टर', 'nav.revise': 'दोहराओ', 'nav.teacher': 'शिक्षक',
  'badge.ai_on': 'AI चालू', 'badge.ai_off': 'AI बंद', 'badge.sample': 'सैंपल मोड', 'badge.offline': 'सर्वर बंद',
  'data.on': 'डेटा बचत चालू', 'data.off': 'डेटा बचत',
  // home
  'home.title1': 'देखो, समझो,', 'home.title2': 'याद रखो',
  'home.lead': 'दिमाग़ तस्वीरें सबसे देर तक याद रखता है। इसलिए कक्षा 6–12 के हर पाठ में तस्वीरों वाली याद (Visual Memory) और 3D लैब है। हर फ़ोन पर, धीमे इंटरनेट पर भी।',
  'home.ask': 'आप क्या करना चाहते हैं?',
  'home.foot': 'कोई साइन-अप नहीं। आपकी प्रगति आपके फ़ोन में ही रहती है।',
  'tile.learn.t': 'कोई टॉपिक पढ़ो', 'tile.learn.d': 'कक्षा चुनो → पाठ। नोट्स, क्विज़, माइंड मैप, फ़्लैशकार्ड — और कोई भी सवाल पूछो (लिखकर या बोलकर)।',
  'tile.lab.t': '3D लैब', 'tile.lab.d': '33 प्रयोग — विज्ञान, गणित और भूगोल को स्लाइडर हिलाकर लाइव देखो।',
  'tile.pyq.t': 'PYQ प्रेडिक्टर', 'tile.pyq.d': 'पिछले ~10 साल के बोर्ड पेपर का पैटर्न → इस साल के संभावित सवाल। CBSE, JAC, बिहार बोर्ड — कक्षा 10 और 12।',
  'tile.map.t': 'समय का नक्शा', 'tile.map.d': 'किसी भी साल में दुनिया का नक्शा कैसा था — इतिहास और भूगोल के लिए।',
  'tile.progress.t': 'अपनी गलतियाँ दोहराओ', 'tile.progress.d': 'गलत सवाल 1, 3, 7, 14 और 21 दिन बाद फिर आते हैं।',
  'tile.nidan.t': 'शिक्षकों के लिए', 'tile.nidan.d': 'कॉपी की फ़ोटो → बच्चा वो गलती क्यों कर रहा है + अभ्यास।',
  // learn page
  'learn.eyebrow': 'कक्षा 6–12 · CBSE / NCERT सिलेबस', 'learn.title': 'कोई टॉपिक पढ़ो',
  'learn.s1': 'अपनी कक्षा चुनो', 'learn.s2': 'अपना पाठ ढूँढो (या सर्च करो)', 'learn.s3': '"नोट्स पढ़ो" या "सवाल पूछो" 🎤 दबाओ',
  'learn.class': 'कक्षा', 'learn.all': 'सभी', 'learn.search': 'टॉपिक खोजो…',
  'learn.read': '📘 नोट्स + क्विज़ पढ़ो', 'learn.preparing': 'तैयार हो रहा है… (1 मिनट तक)',
  'learn.ask': '🙋 सवाल पूछो', 'learn.book': 'NCERT किताब ↗', 'learn.none': 'कोई टॉपिक नहीं मिला।',
  'learn.loading': 'सिलेबस लोड हो रहा है…', 'learn.askph': 'इस टॉपिक के बारे में कुछ भी पूछो…', 'learn.askbtn': 'पूछो',
  'learn.check': 'खुद को जाँचो:',
}

const EN = {
  'nav.home': 'Home', 'nav.study': 'Study', 'nav.lab': '3D Lab',
  'nav.map': 'Map', 'nav.pyq': 'PYQ Predictor', 'nav.revise': 'Revise', 'nav.teacher': 'Teacher',
  'badge.ai_on': 'AI on', 'badge.ai_off': 'AI off', 'badge.sample': 'Sample mode', 'badge.offline': 'Server offline',
  'data.on': 'Data saver ON', 'data.off': 'Data saver',
  'home.title1': 'Dekho, samjho,', 'home.title2': 'yaad rakho',
  'home.lead': 'The brain remembers pictures longest. So every Class 6–12 chapter comes with a Visual Memory story and a 3D lab you can play with. Works on any phone, even on slow internet.',
  'home.ask': 'What do you want to do?',
  'home.foot': 'No sign-up. Your progress stays on your phone.',
  'tile.learn.t': 'Study a topic', 'tile.learn.d': 'Pick your class → chapter. Get notes, quiz, mind map, flashcards — and ask any doubt (type or speak).',
  'tile.lab.t': '3D Lab', 'tile.lab.d': '33 experiments — science, maths and geography you can move and see live.',
  'tile.pyq.t': 'PYQ Predictor', 'tile.pyq.d': '~10 years of board papers → pattern → likely questions this year. CBSE, JAC, Bihar Board — Class 10 & 12.',
  'tile.map.t': 'Time Map', 'tile.map.d': 'See how the world map looked in any year — for History & Geography.',
  'tile.progress.t': 'Revise my mistakes', 'tile.progress.d': 'Questions you got wrong come back after 1, 3, 7, 14 and 21 days.',
  'tile.nidan.t': 'For teachers', 'tile.nidan.d': 'Photo of a worksheet → why the child is making that mistake + practice.',
  'learn.eyebrow': 'Class 6–12 · CBSE / NCERT syllabus', 'learn.title': 'Study a topic',
  'learn.s1': 'Pick your class', 'learn.s2': 'Find your chapter (or search)', 'learn.s3': 'Tap "Read notes" or "Ask a doubt" 🎤',
  'learn.class': 'Class', 'learn.all': 'All', 'learn.search': 'Search topics…',
  'learn.read': '📘 Read notes + quiz', 'learn.preparing': 'Preparing… (up to 1 min)',
  'learn.ask': '🙋 Ask a doubt', 'learn.book': 'NCERT book ↗', 'learn.none': 'No topics match your search.',
  'learn.loading': 'Loading syllabus…', 'learn.askph': 'Ask anything about this topic…', 'learn.askbtn': 'Ask',
  'learn.check': 'Check yourself:',
}

export function getUiLang() {
  try { return localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en' } catch { return 'en' }
}

export function setUiLang(lang) {
  try { localStorage.setItem(KEY, lang) } catch { /* ignore */ }
  document.documentElement.lang = lang === 'hi' ? 'hi' : 'en' // screen readers read Hindi correctly
  window.dispatchEvent(new Event('vidya:lang'))
}

export function t(key, lang = getUiLang()) {
  return (lang === 'hi' ? HI[key] : undefined) ?? EN[key] ?? key
}

// React hook: returns a t() bound to the current language and re-renders when it changes.
export function useUiLang() {
  const [lang, setLang] = useState(getUiLang)
  useEffect(() => {
    const on = () => setLang(getUiLang())
    window.addEventListener('vidya:lang', on)
    return () => window.removeEventListener('vidya:lang', on)
  }, [])
  return { lang, t: (key) => t(key, lang) }
}

// i18n.js — the English / हिंदी switch for the app's own buttons and menus.
// WHY: many Class 6–12 students study in Hindi medium; English-only buttons were confusing.
// HOW: one small dictionary (no library = no extra download). t('key') returns the text in the
// chosen language, falling back to English if a Hindi line is missing.
// FLOW: header "EN / हिं" button -> setUiLang() -> 'vidya:lang' event -> useUiLang() re-renders pages.
import { useEffect, useState } from 'react'

const KEY = 'vidya.uilang'

const HI = {
  // navigation
  'nav.home': 'होम', 'nav.study': 'पढ़ाई', 'nav.video': 'वीडियो', 'nav.lab': '3D लैब',
  'nav.map': 'नक्शा', 'nav.revise': 'दोहराओ', 'nav.teacher': 'शिक्षक',
  'badge.ai_on': 'AI चालू', 'badge.ai_off': 'AI बंद', 'badge.sample': 'सैंपल मोड', 'badge.offline': 'सर्वर बंद',
  'data.on': 'डेटा बचत चालू', 'data.off': 'डेटा बचत',
  // home
  'home.title1': 'पढ़ाई,', 'home.title2': 'आसान',
  'home.lead': 'कक्षा 6–12 के लिए मुफ़्त पढ़ाई साथी। हर फ़ोन पर, धीमे इंटरनेट पर भी चलता है।',
  'home.ask': 'आप क्या करना चाहते हैं?',
  'home.foot': 'कोई साइन-अप नहीं। आपकी प्रगति आपके फ़ोन में ही रहती है।',
  'tile.learn.t': 'कोई टॉपिक पढ़ो', 'tile.learn.d': 'कक्षा चुनो → टॉपिक। नोट्स, क्विज़ और कोई भी सवाल पूछो (लिखकर या बोलकर)।',
  'tile.video.t': 'YouTube वीडियो से नोट्स', 'tile.video.d': 'लेक्चर का लिंक डालो। नोट्स, क्विज़ और माइंड मैप पाओ।',
  'tile.lab.t': '3D लैब', 'tile.lab.d': '14 प्रयोग — स्लाइडर हिलाओ और भौतिकी, रसायन, जीवविज्ञान लाइव देखो।',
  'tile.map.t': 'समय का नक्शा', 'tile.map.d': 'किसी भी साल में दुनिया का नक्शा कैसा था — इतिहास और भूगोल के लिए।',
  'tile.progress.t': 'अपनी गलतियाँ दोहराओ', 'tile.progress.d': 'गलत सवाल 1, 3, 7, 14 और 21 दिन बाद फिर आते हैं।',
  'tile.nidan.t': 'शिक्षकों के लिए', 'tile.nidan.d': 'कॉपी की फ़ोटो → बच्चा वो गलती क्यों कर रहा है + अभ्यास।',
  // video page
  'video.eyebrow': '🎥 वीडियो से नोट्स', 'video.title': 'कोई भी YouTube लेक्चर → नोट्स + क्विज़',
  'video.s1': 'YouTube पर लेक्चर खोलो → Share दबाओ → Copy link',
  'video.s2': 'नीचे वाले बॉक्स में लिंक पेस्ट करो',
  'video.s3': '"नोट्स बनाओ" दबाओ और ~30 सेकंड रुको',
  'video.placeholder': 'YouTube लिंक यहाँ पेस्ट करो…', 'video.go': 'नोट्स बनाओ', 'video.working': 'बन रहा है…',
  'video.sample': 'सैंपल लेसन खोलो', 'video.instead': 'इसकी जगह कक्षा 6–12 में पढ़ो',
  'video.try': 'बस देखना है कैसा दिखता है?',
  'video.get': 'मिलेगा: समय-लिंक वाले नोट्स · क्विज़ · माइंड मैप · फ़्लैशकार्ड · 3D लैब · सवाल पूछो।',
  'video.recent': 'हाल ही में बने', 'video.long': 'लंबे लेक्चर में एक मिनट तक लग सकता है।',
  'video.badlink': 'कृपया YouTube वीडियो का लिंक डालें, जैसे https://www.youtube.com/watch?v=…',
  // learn page
  'learn.eyebrow': 'कक्षा 6–12 · CBSE / NCERT सिलेबस', 'learn.title': 'कोई टॉपिक पढ़ो',
  'learn.s1': 'अपनी कक्षा चुनो', 'learn.s2': 'अपना पाठ ढूँढो (या सर्च करो)', 'learn.s3': '"नोट्स पढ़ो" या "सवाल पूछो" 🎤 दबाओ',
  'learn.class': 'कक्षा', 'learn.all': 'सभी', 'learn.search': 'टॉपिक खोजो…',
  'learn.read': '📘 नोट्स + क्विज़ पढ़ो', 'learn.preparing': 'तैयार हो रहा है… (40 सेकंड तक)',
  'learn.ask': '🙋 सवाल पूछो', 'learn.book': 'NCERT किताब ↗', 'learn.none': 'कोई टॉपिक नहीं मिला।',
  'learn.loading': 'सिलेबस लोड हो रहा है…', 'learn.askph': 'इस टॉपिक के बारे में कुछ भी पूछो…', 'learn.askbtn': 'पूछो',
  'learn.check': 'खुद को जाँचो:',
}

const EN = {
  'nav.home': 'Home', 'nav.study': 'Study', 'nav.video': 'Video', 'nav.lab': '3D Lab',
  'nav.map': 'Map', 'nav.revise': 'Revise', 'nav.teacher': 'Teacher',
  'badge.ai_on': 'AI on', 'badge.ai_off': 'AI off', 'badge.sample': 'Sample mode', 'badge.offline': 'Server offline',
  'data.on': 'Data saver ON', 'data.off': 'Data saver',
  'home.title1': 'Padhai,', 'home.title2': 'aasaan',
  'home.lead': 'Free study helper for Class 6–12. Works on any phone, even on slow internet.',
  'home.ask': 'What do you want to do?',
  'home.foot': 'No sign-up. Your progress stays on your phone.',
  'tile.learn.t': 'Study a topic', 'tile.learn.d': 'Pick your class → topic. Get notes, quiz and ask any doubt (type or speak).',
  'tile.video.t': 'Notes from a YouTube video', 'tile.video.d': 'Paste a lecture link. Get notes, quiz and mind map.',
  'tile.lab.t': '3D Lab', 'tile.lab.d': '14 experiments — move sliders and see physics, chemistry, biology live.',
  'tile.map.t': 'Time Map', 'tile.map.d': 'See how the world map looked in any year — for History & Geography.',
  'tile.progress.t': 'Revise my mistakes', 'tile.progress.d': 'Questions you got wrong come back after 1, 3, 7, 14 and 21 days.',
  'tile.nidan.t': 'For teachers', 'tile.nidan.d': 'Photo of a worksheet → why the child is making that mistake + practice.',
  'video.eyebrow': '🎥 Video se notes', 'video.title': 'Any YouTube lecture → notes + quiz',
  'video.s1': 'Open the lecture on YouTube → tap Share → Copy link',
  'video.s2': 'Paste the link in the box below',
  'video.s3': 'Press "Make notes" and wait ~30 seconds',
  'video.placeholder': 'Paste YouTube link here…', 'video.go': 'Make notes', 'video.working': 'Working…',
  'video.sample': 'Open a sample lesson', 'video.instead': 'Study the topic in Class 6–12 instead',
  'video.try': 'Just want to see how it looks?',
  'video.get': 'You get: notes with time links · quiz · mind map · flashcards · a 3D lab · ask-a-doubt.',
  'video.recent': 'Recently made', 'video.long': 'Long lectures can take up to a minute.',
  'video.badlink': 'Please paste a YouTube video link, e.g. https://www.youtube.com/watch?v=…',
  'learn.eyebrow': 'Class 6–12 · CBSE / NCERT syllabus', 'learn.title': 'Study a topic',
  'learn.s1': 'Pick your class', 'learn.s2': 'Find your chapter (or search)', 'learn.s3': 'Tap "Read notes" or "Ask a doubt" 🎤',
  'learn.class': 'Class', 'learn.all': 'All', 'learn.search': 'Search topics…',
  'learn.read': '📘 Read notes + quiz', 'learn.preparing': 'Preparing… (up to 40 s)',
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

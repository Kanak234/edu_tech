"""
langdetect.py — "jis language me sawaal, usi me jawab".

WHY: a Jharkhand/Bihar student may type a doubt in English, in Hinglish ("photosynthesis kya hota hai?")
or in Hindi (Devanagari). Earlier the answer language came only from the dropdown, so a Hinglish
question could get a pure-English answer. Now the QUESTION itself decides the answer language.

HOW (no AI, no library, works offline, < 1 ms):
  1. Count Devanagari letters (Unicode U+0900–U+097F). Mostly Devanagari  -> "hindi".
  2. Otherwise count common Hindi words written in Roman script (kya, hai, kaise...).
     Two or more such words (or 1 word in a very short question)   -> "hinglish".
  3. Else                                                         -> "english".
FLOW: lecture.ask_doubt() and pyq.predict() call detect_language() -> the key is used with
LANGUAGE_RULES (lecture.py) to tell the AI which language to write in.
"""

from __future__ import annotations

import re

# Common Hindi words as students type them in Roman script. Short, very common words only —
# English words that look the same ("me", "to", "do", "the") are deliberately left OUT so an
# English question is never mistaken for Hinglish.
HINGLISH_WORDS = {
    "kya", "kyaa", "hai", "hain", "hota", "hoti", "hote", "kaise", "kaisa", "kaisi", "kyu", "kyun", "kyon",
    "kaun", "kab", "kahan", "kitna", "kitne", "kitni", "ka", "ki", "ke", "mein", "mai", "main", "se",
    "aur", "ya", "yeh", "ye", "woh", "wo", "ko", "nahi", "nahin", "bhi", "tha", "thi", "the_",
    "karo", "kare", "karte", "karna", "kar", "batao", "bataiye", "samjhao", "samjhaiye", "matlab",
    "sakte", "sakta", "chahiye", "liye", "wala", "wali", "wale", "padhai", "sawal", "jawab", "kuch",
    "isko", "usko", "iska", "uska", "agar", "toh", "jab", "phir", "fir", "bhai", "sir", "hum", "aap",
    "mujhe", "humein", "lagta", "dekho", "bolo", "likho", "bata", "samajh", "aata", "hoga", "hogi",
}

_DEVANAGARI = re.compile(r"[ऀ-ॿ]")
_LATIN = re.compile(r"[A-Za-z]")
_WORD = re.compile(r"[a-z]+")


def detect_language(text: str) -> str:
    """Return "hindi" | "hinglish" | "english" for a student's question (see module doc)."""
    text = (text or "").strip()
    if not text:
        return "english"
    deva = len(_DEVANAGARI.findall(text))
    latin = len(_LATIN.findall(text))
    # Step 1: Devanagari script. Technical words in English ("DNA", "Ohm") are normal in Hindi
    # questions, so Hindi wins as soon as Devanagari is at least ~30% of the letters.
    if deva and deva >= 0.3 * (deva + latin):
        return "hindi"
    # Step 2: Roman script — look for Hindi words.
    words = _WORD.findall(text.lower())
    hits = sum(1 for w in words if w in HINGLISH_WORDS)
    if hits >= 2 or (hits == 1 and len(words) <= 4):
        return "hinglish"
    return "english"


def same_language_rule(language: str) -> str:
    """Extra instruction for the AI so it does not drift back to English halfway through."""
    return {
        "hindi": "The student wrote in Hindi (Devanagari). Reply ONLY in Hindi Devanagari script.",
        "hinglish": ("The student wrote in Hinglish (Hindi words in Roman script). Reply ONLY in Hinglish "
                     "in Roman script — never Devanagari, never pure formal English."),
        "english": "The student wrote in English. Reply in simple English.",
    }.get(language, "")

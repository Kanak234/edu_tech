"""
demo_data.py — built-in SAMPLE results, used when Gemini is not available.

WHY (worst-case preparation): on stage the Wi-Fi can die or the API key can hit a
quota. Demo mode still shows every screen working. Demo results are ALWAYS
labelled `source: "demo"` and the UI shows a clear "Sample data" banner, so we
never pretend sample data is a real AI result.

Used by NIDAN (worksheet diagnosis) when no AI is connected.
"""

from __future__ import annotations

from copy import deepcopy
from typing import Any

DEMO_NIDAN: dict[str, Any] = {
    "detected_subject": "subtraction",
    "transcription": "52 - 27 = 35\n40 - 18 = 38\n63 - 21 = 42\n71 - 46 = 35\n85 - 32 = 53",
    "items": [
        {"question": "52 − 27", "child_answer": "35", "correct_answer": "25", "is_correct": False,
         "error_type": "smaller_from_larger",
         "explanation": "In the ones place the child did 7 − 2 = 5 instead of borrowing (12 − 7 = 5) and kept tens 5 − 2 = 3."},
        {"question": "40 − 18", "child_answer": "38", "correct_answer": "22", "is_correct": False,
         "error_type": "smaller_from_larger",
         "explanation": "Did 8 − 0 = 8 instead of borrowing to make 10 − 8 = 2."},
        {"question": "63 − 21", "child_answer": "42", "correct_answer": "42", "is_correct": True,
         "error_type": "none", "explanation": "Correct — no borrowing needed."},
        {"question": "71 − 46", "child_answer": "35", "correct_answer": "25", "is_correct": False,
         "error_type": "smaller_from_larger",
         "explanation": "Did 6 − 1 = 5 in the ones place instead of borrowing (11 − 6 = 5) and did not reduce the tens."},
        {"question": "85 − 32", "child_answer": "53", "correct_answer": "53", "is_correct": True,
         "error_type": "none", "explanation": "Correct — no borrowing needed."},
    ],
    "error_patterns": [
        {"error_type": "smaller_from_larger", "count": 3,
         "description": "Always subtracts the smaller digit from the larger one in each column instead of borrowing."},
    ],
    "learning_level": "Can subtract 2-digit numbers WITHOUT borrowing; borrowing not yet learnt",
    "root_cause": "The child sees each column as a separate problem and has not understood that 1 ten = 10 ones.",
    "practice": [
        {"question": "32 − 17", "answer": "15", "hint": "Can you take 7 from 2? Borrow 1 ten → 12 − 7."},
        {"question": "45 − 28", "answer": "17", "hint": "Borrow 1 ten: 15 − 8 in the ones place."},
        {"question": "60 − 24", "answer": "36", "hint": "0 is smaller than 4 — borrow to make 10."},
        {"question": "Show 34 with bundles: how many tens and ones? Now take away 16.", "answer": "18",
         "hint": "Open one bundle of ten into 10 loose sticks."},
        {"question": "53 − 29", "answer": "24", "hint": "13 − 9 in ones, then 4 − 2 in tens."},
    ],
    "teacher_tip": "Use 10-stick bundles: let the child physically open a bundle when ones are not enough, then move to written borrowing.",
    "parent_message_hindi": (
        "Aapka bachcha bina udhaar wale ghatav sahi kar raha hai. Udhaar (borrowing) wale sawal abhi seekh raha hai. "
        "Ghar par 10-10 teeliyon ke bundle se ghatav ka khel karwayein."
    ),
}


def demo_nidan() -> dict[str, Any]:
    return deepcopy(DEMO_NIDAN)

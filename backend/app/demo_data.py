"""
demo_data.py — built-in SAMPLE results, used when Gemini is not available.

WHY (worst-case preparation): on stage the Wi-Fi can die or the API key can hit a
quota. Demo mode still shows every screen working. Demo results are ALWAYS
labelled `source: "demo"` and the UI shows a clear "Sample data" banner, so we
never pretend sample data is a real AI result.

These samples are not tied to any real YouTube video (video_id is None).
"""

from __future__ import annotations

from copy import deepcopy
from typing import Any

DEMO_LESSONS: dict[str, dict[str, Any]] = {
    "projectile": {
        "title": "Projectile Motion — Class 11 Physics (sample lesson)",
        "subject": "Physics",
        "summary": (
            "A projectile is any object thrown into the air that moves only under gravity. "
            "Its motion splits into two independent parts: constant horizontal velocity and "
            "uniformly accelerated vertical motion. Combining them gives a parabolic path. "
            "The lesson derives time of flight, maximum height and horizontal range, and shows "
            "why 45° gives the maximum range on level ground."
        ),
        "notes": [
            {"timestamp_sec": 0, "heading": "What is a projectile?", "points": [
                "An object launched into the air that moves only under gravity (air resistance ignored).",
                "Examples: a thrown ball, a cricket shot, water from a hose.",
            ]},
            {"timestamp_sec": 0, "heading": "Splitting the motion", "points": [
                "Horizontal: ux = u cosθ stays constant (no horizontal force).",
                "Vertical: uy = u sinθ, acceleration = −g.",
                "The two motions are independent of each other.",
            ]},
            {"timestamp_sec": 0, "heading": "Key formulas", "points": [
                "Time of flight T = 2u sinθ / g",
                "Maximum height H = u² sin²θ / 2g",
                "Range R = u² sin2θ / g",
            ]},
            {"timestamp_sec": 0, "heading": "Maximum range", "points": [
                "R is largest when sin2θ = 1, i.e. θ = 45°.",
                "Complementary angles (30° and 60°) give the same range.",
            ]},
        ],
        "key_concepts": [
            {"term": "Trajectory", "explanation": "The curved (parabolic) path followed by a projectile."},
            {"term": "Time of flight", "explanation": "Total time the projectile stays in the air: 2u sinθ / g."},
            {"term": "Range", "explanation": "Horizontal distance covered: u² sin2θ / g."},
            {"term": "Independence of motion", "explanation": "Horizontal and vertical motions do not affect each other."},
        ],
        "quiz": [
            {"question": "Which quantity stays constant during projectile motion (no air resistance)?",
             "options": ["Vertical velocity", "Horizontal velocity", "Speed", "Height"],
             "answer_index": 1, "explanation": "No horizontal force acts, so ux = u cosθ never changes.",
             "concept": "Independence of motion", "timestamp_sec": 0},
            {"question": "At what launch angle is the range maximum on level ground?",
             "options": ["30°", "45°", "60°", "90°"],
             "answer_index": 1, "explanation": "R = u² sin2θ / g is maximum when sin2θ = 1, i.e. θ = 45°.",
             "concept": "Range", "timestamp_sec": 0},
            {"question": "Which pair of angles gives the SAME range for the same speed?",
             "options": ["20° and 40°", "30° and 60°", "45° and 90°", "10° and 30°"],
             "answer_index": 1, "explanation": "sin(2×30°) = sin(2×60°), so complementary angles give equal range.",
             "concept": "Range", "timestamp_sec": 0},
            {"question": "The time of flight of a projectile is:",
             "options": ["u sinθ / g", "2u sinθ / g", "u² sinθ / g", "2u cosθ / g"],
             "answer_index": 1, "explanation": "Going up takes u sinθ / g; coming down takes the same, so T = 2u sinθ / g.",
             "concept": "Time of flight", "timestamp_sec": 0},
            {"question": "What is the vertical velocity at the highest point?",
             "options": ["Maximum", "Equal to u", "Zero", "Equal to g"],
             "answer_index": 2, "explanation": "At the top the object stops rising before falling, so vy = 0.",
             "concept": "Trajectory", "timestamp_sec": 0},
        ],
        "mindmap_root": "Projectile Motion",
        "mindmap": [
            {"label": "Components", "children": ["Horizontal: u cosθ (constant)", "Vertical: u sinθ, a = −g"]},
            {"label": "Formulas", "children": ["T = 2u sinθ / g", "H = u² sin²θ / 2g", "R = u² sin2θ / g"]},
            {"label": "Special cases", "children": ["Max range at 45°", "30° & 60° same range", "90° → R = 0"]},
            {"label": "Examples", "children": ["Cricket ball", "Water fountain", "Long jump"]},
        ],
        "simulation": {
            "template_id": "projectile", "title": "Projectile Motion Lab",
            "explanation": "Change speed, angle and gravity and watch how range and height change.",
            "try_this": ["Set the angle to 30°, note the range, then try 60°.",
                         "Set gravity to 1.6 (the Moon) and see how far the ball goes.",
                         "Double the speed: does the range double or become 4×?"],
            "params": {"velocity": 20, "angle": 45, "gravity": 9.8},
        },
    },
    "bst": {
        "title": "Binary Search Tree — Data Structures (sample lesson)",
        "subject": "Computer Science",
        "summary": (
            "A binary search tree (BST) keeps keys ordered: every key in a node's left subtree is smaller "
            "and every key in its right subtree is larger. This ordering lets search, insert and delete "
            "follow one path from the root, taking O(h) time where h is the tree height — O(log n) when "
            "balanced, O(n) when the tree becomes skewed. An in-order traversal visits keys in sorted order."
        ),
        "notes": [
            {"timestamp_sec": 0, "heading": "BST property", "points": [
                "Left subtree keys < node key < right subtree keys.",
                "The property holds for every node, not just the root.",
            ]},
            {"timestamp_sec": 0, "heading": "Search and insert", "points": [
                "Compare with the current node: go left if smaller, right if larger.",
                "Insert at the empty spot where the search ends.",
            ]},
            {"timestamp_sec": 0, "heading": "Time complexity", "points": [
                "O(h) for search/insert/delete.",
                "Balanced tree: h ≈ log₂ n. Skewed tree (sorted input): h = n.",
            ]},
            {"timestamp_sec": 0, "heading": "Traversals", "points": [
                "In-order (Left, Root, Right) gives sorted output.",
                "Pre-order and post-order are used for copying/deleting trees.",
            ]},
        ],
        "key_concepts": [
            {"term": "BST property", "explanation": "Smaller keys on the left, larger keys on the right — at every node."},
            {"term": "Height", "explanation": "Length of the longest root-to-leaf path; decides the speed of operations."},
            {"term": "Skewed tree", "explanation": "A BST that looks like a linked list, e.g. after inserting sorted keys."},
            {"term": "In-order traversal", "explanation": "Visits Left, Root, Right — prints a BST in sorted order."},
        ],
        "quiz": [
            {"question": "In a BST, where is a key smaller than the root stored?",
             "options": ["Right subtree", "Left subtree", "At the root", "Anywhere"],
             "answer_index": 1, "explanation": "Smaller keys always go to the left subtree.",
             "concept": "BST property", "timestamp_sec": 0},
            {"question": "Which traversal prints a BST in sorted order?",
             "options": ["Pre-order", "Post-order", "In-order", "Level-order"],
             "answer_index": 2, "explanation": "In-order visits Left, Root, Right, which is ascending order in a BST.",
             "concept": "In-order traversal", "timestamp_sec": 0},
            {"question": "Worst-case search time in a BST with n keys is:",
             "options": ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
             "answer_index": 2, "explanation": "A skewed BST has height n, so search may visit every node.",
             "concept": "Skewed tree", "timestamp_sec": 0},
            {"question": "Inserting 1, 2, 3, 4, 5 in this order into an empty BST gives:",
             "options": ["A balanced tree", "A right-skewed tree", "A left-skewed tree", "A complete tree"],
             "answer_index": 1, "explanation": "Each new key is larger, so every node goes to the right.",
             "concept": "Skewed tree", "timestamp_sec": 0},
            {"question": "Search, insert and delete in a BST take time proportional to:",
             "options": ["Number of leaves", "Height of the tree", "Number of edges", "Root value"],
             "answer_index": 1, "explanation": "Each operation follows a single root-to-leaf path: O(h).",
             "concept": "Height", "timestamp_sec": 0},
        ],
        "mindmap_root": "Binary Search Tree",
        "mindmap": [
            {"label": "Property", "children": ["Left < Node", "Right > Node", "Holds at every node"]},
            {"label": "Operations", "children": ["Search O(h)", "Insert O(h)", "Delete O(h)"]},
            {"label": "Shape", "children": ["Balanced: h ≈ log n", "Skewed: h = n"]},
            {"label": "Traversals", "children": ["In-order → sorted", "Pre-order", "Post-order"]},
        ],
        "simulation": {
            "template_id": "bst", "title": "BST Builder",
            "explanation": "Watch random keys get inserted one by one, then follow the highlighted search path.",
            "try_this": ["Increase the number of keys and look at how tall the tree gets.",
                         "Change the seed to get a different insertion order.",
                         "Count the comparisons on the highlighted search path."],
            "params": {"nodes": 10, "speed": 1.5, "seed": 7},
        },
    },
}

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


def demo_key(hint: str = "") -> str:
    """Which sample fits words in `hint` (e.g. the video title)."""
    text = (hint or "").lower()
    return "bst" if any(w in text for w in ("tree", "bst", "dsa", "data structure", "algorithm", "search")) else "projectile"


def demo_lesson(hint: str = "") -> dict[str, Any]:
    """Pick the sample whose topic matches words in `hint` (e.g. the video title)."""
    return deepcopy(DEMO_LESSONS[demo_key(hint)])


def demo_lesson_by_id(lesson_id: str) -> dict[str, Any] | None:
    """Demo lesson ids look like 'demo-<key>-<videoId>' so a doubt can find its sample again."""
    parts = (lesson_id or "").split("-")
    if len(parts) < 2 or parts[1] not in DEMO_LESSONS:
        return None
    return {**deepcopy(DEMO_LESSONS[parts[1]]), "source": "demo"}


def demo_nidan() -> dict[str, Any]:
    return deepcopy(DEMO_NIDAN)

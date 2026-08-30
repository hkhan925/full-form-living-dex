"""Generate the fixture that pins the TypeScript selection to the Python one.

The layout maths exists twice: Python computes it for the CLI and the verified
regression tests, TypeScript computes it live so settings can be changed without
a rebuild. Two implementations drift. This records what Python produces for a
spread of settings, and web/src/conformance.test.ts replays it.

Run after changing anything in livingdex/settings.py or livingdex/layout.py:
    python scripts/gen_conformance.py
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))

from livingdex import build_catalog, compute_layout  # noqa: E402

OUT = os.path.join(ROOT, "web", "src", "conformance.fixture.json")

GAMES = ["legends-za", "scarlet-violet", "sword-shield", "legends-arceus"]

# A spread wide enough that a difference in any single rule shows up, including
# combinations, since toggles interact through the shared position counter.
CASES = [
    {},
    {"appendix": True},
    {"legendary_forms": "all"},
    {"gender_differences": False},
    {"dlc_repeats": False},
    {"reduce": {"alcremie": "reduced"}},
    {"reduce": {"alcremie": "one", "unown": "one", "vivillon": "one"}},
    {"offset_boxes": 3},
    {"offset_boxes": 2, "legendary_forms": "all", "appendix": True,
     "reduce": {"alcremie": "reduced"}},
    {"dlc_repeats": False, "gender_differences": False,
     "reduce": {"alcremie": "one", "unown": "one", "vivillon": "one"}},
]

# Sampling rather than every entry: enough to catch an ordering shift without a
# multi-megabyte fixture.
STRIDE = 97


def main():
    cases = []
    for game in GAMES:
        catalog = build_catalog(game)
        for overrides in CASES:
            layout = compute_layout(catalog, overrides)
            entries = layout["entries"]
            cases.append({
                "game": game,
                "settings": overrides,
                "total": layout["total_entries"],
                "sections": [
                    {"dex": s["dex"], "entries": s["entries"],
                     "start_box": s["start_box"], "start_slot": s["start_slot"],
                     "end_box": s["end_box"], "end_slot": s["end_slot"]}
                    for s in layout["sections"]
                ],
                "samples": [
                    {"position": e["position"], "box": e["box"],
                     "slot": e["slot"], "form": e["form"], "gender": e["gender"]}
                    for e in entries[::STRIDE]
                ],
            })

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"stride": STRIDE, "cases": cases}, f, indent=1)

    size = os.path.getsize(OUT) / 1024
    print(f"{len(cases)} cases -> {os.path.relpath(OUT, ROOT)} ({size:.0f} KB)")


if __name__ == "__main__":
    main()

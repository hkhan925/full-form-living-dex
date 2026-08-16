"""Report sprite asset quality across a built layout.

Coverage is inverted from need: the cosmetic sub-forms that most require visual
disambiguation (Alcremie's 63 creams, Furfrou's trims) are exactly the ones with
only a small pixel sprite. A frontend needs to know that up front.
"""

import glob
import json
import os
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

for path in sorted(glob.glob(os.path.join(ROOT, "data", "layouts", "*.json"))):
    layout = json.load(open(path, encoding="utf-8"))
    tiers = Counter(e["sprite_tier"] for e in layout["entries"])
    total = layout["total_entries"]
    missing = sum(1 for e in layout["entries"] if not e["sprite_url"])
    print(f"{layout['game']:<16} {total:>5} entries", end="  ")
    print("  ".join(f"{t or 'none'}={n}" for t, n in tiers.most_common()), end="")
    print(f"   missing={missing}")

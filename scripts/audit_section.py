"""Check that a section's positions run contiguously with no gaps or overlaps.

An ordering fault inside a section is invisible in the totals - the count can be
right while entries sit in the wrong order - so this walks the whole section.
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

game, dex = sys.argv[1], sys.argv[2]
layout = json.load(open(os.path.join(ROOT, "data", "layouts", f"{game}.json"),
                       encoding="utf-8"))
entries = [e for e in layout["entries"] if e["dex"] == dex]

# positions strictly increasing by 1
bad = [(a, b) for a, b in zip(entries, entries[1:]) if b["position"] != a["position"] + 1]
print(f"{dex}: {len(entries)} entries, {len(bad)} position gaps")

# dex numbers must be non-decreasing, and each number contiguous
seen, last, breaks = {}, 0, []
for e in entries:
    if e["dex_no"] < last:
        breaks.append(("out of order", e["dex_no"], e["position"]))
    last = e["dex_no"]
    seen.setdefault(e["dex_no"], []).append(e["position"])
for n, ps in seen.items():
    if ps != list(range(ps[0], ps[0] + len(ps))):
        breaks.append(("non-contiguous", n, ps[0]))
print(f"  dex numbers: {len(seen)}, ordering breaks: {len(breaks)}")
for b in breaks[:5]:
    print("   ", b)

if len(sys.argv) > 3:
    around = int(sys.argv[3])
    print(f"\n  around dex #{around}:")
    for e in entries:
        if around - 1 <= e["dex_no"] <= around + 1:
            print(f"    #{e['dex_no']:<4} pos {e['position']:<5} "
                  f"Box {e['box']:>2} slot {e['slot']:>2}  {e['display_name']}")

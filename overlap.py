"""Report species that occupy positions in more than one dex section.

These repeats are the point of a full living dex: the game registers the species
once, but the player fills a slot for it in every dex it appears in.
"""
import json
import sys
from collections import defaultdict

layout = json.load(open(sys.argv[1], encoding="utf-8"))

dexes = defaultdict(set)
for e in layout["entries"]:
    dexes[e["species"]].add(e["dex"])

counts = defaultdict(int)
for sp, ds in dexes.items():
    counts[len(ds)] += 1

print(f"game: {layout['game']}   total entries: {len(layout['entries'])}")
for n in sorted(counts, reverse=True):
    print(f"  species appearing in {n} dex(es): {counts[n]}")

repeated = sorted(sp for sp, ds in dexes.items() if len(ds) == max(counts))
print(f"\nexamples in all {max(counts)}: {', '.join(repeated[:8])}")

want = sys.argv[2] if len(sys.argv) > 2 else repeated[0]
print(f"\npositions for '{want}':")
for e in layout["entries"]:
    if e["species"] == want:
        print(f"  {e['dex']:<12} #{e['dex_no']:<4} Box {e['box']:>2} slot {e['slot']:>2}   {e['form']}")

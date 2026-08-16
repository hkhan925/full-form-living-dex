import json
import sys

BOX = 30
d = json.load(open(sys.argv[1], encoding="utf-8"))
lo, hi = int(sys.argv[2]), int(sys.argv[3])

flat = []
for r in d["species"]:
    for e in r["entries"]:
        flat.append((r["dex_no"], r["species"], e))

for i, (dex_no, sp, e) in enumerate(flat, start=1):
    if lo <= i <= hi:
        box, slot = (i - 1) // BOX + 1, (i - 1) % BOX + 1
        print(f"{i:>4}  Box{box:>3} slot{slot:>3}  #{dex_no:<4} {e}")
print(f"\ntotal={len(flat)}")

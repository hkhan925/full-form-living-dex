import json
import sys

d = json.load(open(sys.argv[1], encoding="utf-8"))
by = {r["species"]: r for r in d["species"]}
for s in sys.argv[2:]:
    r = by.get(s)
    if not r:
        print(f"{s}: NOT IN THIS DEX\n")
        continue
    print(f"#{r['dex_no']} {s} -> {r['count']} entries (pos {r['start_pos']}-{r['end_pos']})")
    short = [x.replace(s + "-", "") for x in r["entries"]]
    print("    " + ", ".join(short))
    for n in r["notes"]:
        print("    note: " + n)
    print()

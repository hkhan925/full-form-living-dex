import json
import sys

d = json.load(open(sys.argv[1], encoding="utf-8"))
for r in d["species"]:
    if r["count"] > 1:
        short = [e.replace(r["species"] + "-", "") for e in r["entries"]]
        print(f"#{r['dex_no']:>3} {r['species']:<16} {r['count']:>2}  "
              f"[{r['start_pos']}-{r['end_pos']}]  {', '.join(short)}")

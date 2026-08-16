"""Spike: expand a regional dex into full-form living-dex box entries.

Purpose is calibration, not production. Computes a predicted entry count for a
dex so it can be checked against a dex the user has already physically built.
"""

import json
import os
import sys
import urllib.request

CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cache")
os.makedirs(CACHE, exist_ok=True)

BOX_SIZE = 30


def get(url):
    key = url.replace("https://pokeapi.co/api/v2/", "").strip("/").replace("/", "_") + ".json"
    path = os.path.join(CACHE, key)
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    req = urllib.request.Request(url, headers={"User-Agent": "livingdex-spike/0.1"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read().decode("utf-8"))
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f)
    return data


# Species whose PokeAPI shape misrepresents what is storable in a box.
# value = explicit entry count, reason
MANUAL = {
    # 14 varieties = 7 meteor + 7 core, neither flagged battle_only.
    # Only 7 distinct Pokemon exist; meteor/core is an HP-driven battle state.
    "minior": (7, "7 colours; meteor/core is a battle state, not a stored form"),
    # Carry 20 pattern forms in data, but every pattern shares one sprite in
    # game - the pattern only becomes visible on Vivillon.
    "scatterbug": (1, "pattern forms are not visually distinct until Vivillon"),
    "spewpa": (1, "pattern forms are not visually distinct until Vivillon"),
}

# Per-game form availability - the one thing PokeAPI cannot express. A species
# listed here is restricted to exactly these forms in that game; anything not
# listed is unrestricted. Populated from validation against built dexes, not
# sourced exhaustively upfront.
GAME_FORMS = {
    "lumiose-city": {
        "vivillon": ["vivillon-meadow", "vivillon-marine", "vivillon-garden"],
    },
}

# Varieties that exist in the API but are not obtainable in an ordinary
# playthrough of any of the target games (event distributions, cosplay, GMax).
VARIETY_EXCLUDE_SUBSTRINGS = ("-gmax", "-cap", "cosplay", "rock-star", "belle",
                              "pop-star", "phd", "libre", "-starter", "-totem",
                              "-eternal", "-own-tempo", "-ash", "-battle-bond",
                              "spiky-eared",
                              # Roaming Gimmighoul cannot be caught - it is
                              # collected as coins, so only Chest form is stored.
                              "gimmighoul-roaming")


# Event-only entries that appear at the FORM level rather than as varieties.
# Exclusion has to run at both levels - the two-level tree bites here.
FORM_EXCLUDE_SUBSTRINGS = ("spiky-eared", "-cap", "cosplay", "-totem")


def variety_allowed(name):
    return not any(s in name for s in VARIETY_EXCLUDE_SUBSTRINGS)


def form_allowed(name):
    return not any(s in name for s in FORM_EXCLUDE_SUBSTRINGS)


def genders_are_varieties(variety_names):
    """Meowstic/Indeedee/Basculegion/Oinkologne shape: the genders already ARE
    separate varieties, so multiplying by 2 would double-count."""
    return any(n.endswith("-male") or n.endswith("-female") for n in variety_names)


def expand_species(species_name, dex_name):
    """Return (entries, notes) for one dex slot."""
    sp = get(f"https://pokeapi.co/api/v2/pokemon-species/{species_name}")
    notes = []
    allowed_forms = GAME_FORMS.get(dex_name, {}).get(species_name)

    if species_name in MANUAL:
        count, reason = MANUAL[species_name]
        return [f"{species_name}#{i+1}" for i in range(count)], [f"MANUAL: {reason}"]

    # Legendaries and mythicals are catchable once per save file, so their
    # variant forms cannot all be obtained with the player's own OT. They get a
    # single slot regardless of how many forms exist (Genesect's Drives, Hoopa
    # Unbound, Magearna Original Colour, Zygarde 10%).
    if sp["is_legendary"] or sp["is_mythical"]:
        default = next(v["pokemon"]["name"] for v in sp["varieties"] if v["is_default"])
        return [default], ["legendary/mythical - collapsed to one slot"]

    variety_names = [v["pokemon"]["name"] for v in sp["varieties"]]
    kept_varieties = [n for n in variety_names if variety_allowed(n)]
    dropped = set(variety_names) - set(kept_varieties)
    if dropped:
        notes.append(f"dropped varieties: {sorted(dropped)}")

    # Meowstic/Indeedee/Basculegion/Oinkologne express gender AS varieties, so
    # a per-variety multiply would double-count them.
    gender_is_variety = genders_are_varieties(variety_names)

    entries = []
    for vname in kept_varieties:
        poke = get(f"https://pokeapi.co/api/v2/pokemon/{vname}")
        # Gender difference is a property of the VARIETY, not the species:
        # Raichu has a female sprite, Alolan Raichu does not.
        has_female = bool(poke["sprites"].get("front_female"))
        form_names = [f["name"] for f in poke["forms"]]
        if len(form_names) > 1:
            # Cosmetic sub-forms live here (Furfrou trims, Unown letters,
            # Alcremie sweets) - NOT in varieties.
            notes.append(f"{vname}: {len(form_names)} cosmetic sub-forms")
        kept_forms = []
        for fname in form_names:
            form = get(f"https://pokeapi.co/api/v2/pokemon-form/{fname}")
            if form["is_battle_only"] or form["is_mega"]:
                notes.append(f"excluded battle-only/mega: {fname}")
                continue
            if not form_allowed(fname):
                notes.append(f"excluded event-only form: {fname}")
                continue
            kept_forms.append(fname)

        if allowed_forms is not None:
            before = len(kept_forms)
            kept_forms = [f for f in kept_forms if f in allowed_forms]
            notes.append(f"{vname}: per-game form limit {before} -> {len(kept_forms)}")

        if has_female and not gender_is_variety:
            notes.append(f"{vname}: gender x2")
            for fname in kept_forms:
                entries.append(fname + " (M)")
                entries.append(fname + " (F)")
        else:
            if has_female and gender_is_variety:
                notes.append(f"{vname}: gender already a variety - not multiplied")
            entries.extend(kept_forms)

    return entries, notes


def main(dex_name):
    dex = get(f"https://pokeapi.co/api/v2/pokedex/{dex_name}")
    slots = sorted(dex["pokemon_entries"], key=lambda e: e["entry_number"])
    print(f"# {dex_name}: {len(slots)} dex numbers", file=sys.stderr)

    all_entries = []
    report = []
    for i, slot in enumerate(slots):
        name = slot["pokemon_species"]["name"]
        num = slot["entry_number"]
        entries, notes = expand_species(name, dex_name)
        start = len(all_entries) + 1
        all_entries.extend(entries)
        report.append({
            "dex_no": num, "species": name, "count": len(entries),
            "start_pos": start, "end_pos": len(all_entries),
            "entries": entries, "notes": notes,
        })
        if (i + 1) % 25 == 0:
            print(f"  ... {i+1}/{len(slots)}", file=sys.stderr)

    total = len(all_entries)
    out = {
        "dex": dex_name,
        "dex_numbers": len(slots),
        "total_entries": total,
        "boxes_used": (total + BOX_SIZE - 1) // BOX_SIZE,
        "last_box": (total + BOX_SIZE - 1) // BOX_SIZE,
        "last_slot": ((total - 1) % BOX_SIZE) + 1,
        "species": report,
    }
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), f"{dex_name}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2)

    print(f"\n=== {dex_name} ===")
    print(f"dex numbers      : {len(slots)}")
    print(f"expanded entries : {total}")
    print(f"boxes            : {out['boxes_used']}")
    print(f"last entry at    : Box {out['last_box']}, slot {out['last_slot']}")
    print(f"\nwrote {path}")

    multi = [r for r in report if r["count"] > 1]
    print(f"\nspecies expanding to >1 entry: {len(multi)}")
    big = sorted(multi, key=lambda r: -r["count"])[:15]
    print("\nlargest expansions:")
    for r in big:
        print(f"  #{r['dex_no']:>3} {r['species']:<22} -> {r['count']:>3} entries "
              f"(pos {r['start_pos']}-{r['end_pos']})")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "lumiose-city")

"""How much does Alcremie cost across the Galar-region dexes?"""
from expand import get, expand_species

for dex_name in ("galar", "isle-of-armor", "crown-tundra"):
    dex = get(f"https://pokeapi.co/api/v2/pokedex/{dex_name}")
    hits = [e for e in dex["pokemon_entries"]
            if e["pokemon_species"]["name"] in ("alcremie", "milcery")]
    if not hits:
        print(f"{dex_name:<14} - neither Milcery nor Alcremie")
        continue
    for h in sorted(hits, key=lambda e: e["entry_number"]):
        name = h["pokemon_species"]["name"]
        entries, _ = expand_species(name, dex_name)
        print(f"{dex_name:<14} #{h['entry_number']:<4} {name:<10} {len(entries):>3} entries")

"""Where the pipeline reads its inputs and writes what the web app consumes."""

from pathlib import Path

PIPELINE = Path(__file__).resolve().parent.parent
ROOT = PIPELINE.parent

# Inputs.
RULES = PIPELINE / "rules.json"
CACHE = PIPELINE / "pokeapi-cache.json"
ENCOUNTERS = PIPELINE / "encounters.json"
NEVER_SHINY = PIPELINE / "never_shiny.json"
GENDER_DIFFERENCES = PIPELINE / "gender_differences.json"
FORM_DIFFERENCES = PIPELINE / "form_differences.json"

# Outputs, all committed.
CATALOG_DIR = ROOT / "data" / "catalog"
EVOLUTION_DIR = ROOT / "data" / "evolutions"
SPRITE_DIR = ROOT / "web" / "public" / "sprites"

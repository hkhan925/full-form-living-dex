"""The committed catalogues and the committed sprite files must agree.

Rebuilding a catalogue writes upstream URLs back into it, so forgetting to re-run
scripts/fetch_sprites.py would leave the app pointing at files that are not
there. That fails silently in a browser - a grid of broken images - so it is
checked here instead.
"""

import glob
import json
import os

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITE_DIR = os.path.join(ROOT, "web", "public", "sprites")
CATALOGS = sorted(glob.glob(os.path.join(ROOT, "data", "catalog", "*.json")))


@pytest.fixture(scope="module", params=CATALOGS, ids=lambda p: os.path.basename(p))
def catalog(request):
    with open(request.param, encoding="utf-8") as f:
        return json.load(f)


def test_every_sprite_is_local(catalog):
    """No entry may point at a remote host - that is the whole point."""
    remote = {e["sprite_url"] for e in catalog["entries"]
              if not e["sprite_url"].startswith("/sprites/")}
    assert not remote, f"{len(remote)} entries still hotlink: {sorted(remote)[:3]}"


def test_every_referenced_sprite_file_exists(catalog):
    missing = sorted({
        e["sprite_url"] for e in catalog["entries"]
        if not os.path.exists(
            os.path.join(SPRITE_DIR, os.path.basename(e["sprite_url"])))
    })
    assert not missing, f"{len(missing)} missing files, e.g. {missing[:3]}"


def test_upstream_source_is_recorded(catalog):
    """Kept so the fetch stays re-runnable and each file's origin is auditable."""
    assert all(e.get("sprite_source", "").startswith("https://")
               for e in catalog["entries"])


def test_no_orphaned_sprite_files():
    """Every committed file is referenced by some layout."""
    referenced = set()
    for path in CATALOGS:
        with open(path, encoding="utf-8") as f:
            for e in json.load(f)["entries"]:
                referenced.add(os.path.basename(e["sprite_url"]))
    on_disk = {n for n in os.listdir(SPRITE_DIR) if n.endswith(".webp")}
    assert not (on_disk - referenced), f"orphans: {sorted(on_disk - referenced)[:5]}"

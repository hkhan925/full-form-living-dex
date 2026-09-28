import json

import pytest

from livingdex.catalog import GAMES
from livingdex.paths import CATALOG_DIR, EVOLUTIONS


@pytest.fixture(scope="session")
def catalogs():
    return {g: json.loads((CATALOG_DIR / f"{g}.json").read_text("utf-8")) for g in GAMES}


@pytest.fixture(scope="session")
def evolutions():
    return json.loads(EVOLUTIONS.read_text("utf-8"))


def entries(catalog, dex=None):
    return [e for s in catalog["sections"] if dex in (None, s["dex"]) for e in s["entries"]]

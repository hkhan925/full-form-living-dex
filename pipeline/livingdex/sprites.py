"""Which picture each entry gets, and the local copies the app serves.

PokéAPI's records link artwork only for varieties (Galarian Slowbro). Cosmetic
sub-forms (Furfrou's trims, Alcremie's creams) link just a small pixel sprite,
though the sprites repo holds their artwork under the same file name. Female
entries never have artwork. So each entry takes the best of: override, form
artwork, female HOME render, artwork, HOME render, pixel sprite. A male whose
female has no artwork takes the HOME render too, so the pair is drawn alike.
A difference the front hides (Torchic's speck, Sinistea's stamp) is shown by
the HOME back view from Bulbagarden Archives.

The app never hotlinks. `sync` downloads what is missing into
web/public/sprites, downscaled to 160px WebP (about 2x the largest size the UI
draws), and deletes files nothing references. Shiny copies go in
web/public/sprites/shiny under the same names.
"""

import concurrent.futures
import hashlib
import io
import random
import re
import time
import urllib.request

from . import USER_AGENT
from .paths import SPRITE_DIR

BULBAPEDIA = "https://archives.bulbagarden.net/wiki/Special:FilePath/"
# Bulbagarden Archives turns away scripts, but the Internet Archive serves its
# files. The upload path is MediaWiki's: the MD5 of the file name.
ARCHIVE = "https://web.archive.org/web/2025im_/https://archives.bulbagarden.net/media/upload/"

# PokéAPI has no female artwork at any path, and Pyroar, Frillish and Jellicent
# spell gender as a form, so the chain below lands on the male picture for them.
# Bulbapedia has the Sugimori artwork. Keyed by file title, which survives a
# re-upload. The antique Sinistea/Poltchageist lines are not here: they differ
# only on the underside, so every front-facing image is the base one.
OVERRIDES = {
    ("pyroar", "pyroar-female", None): "0668Pyroar-Female.png",
    ("frillish", "frillish-female", None): "0592Frillish-Female.png",
    ("jellicent", "jellicent-female", None): "0593Jellicent-Female.png",
    ("unfezant", "unfezant", "F"): "0521Unfezant-Female.png",
}

# Bulbapedia has no shiny counterpart we can reach from a build, and PokéAPI has
# a shiny HOME render of each of these females.
SHINY_OVERRIDES = {
    "0668Pyroar-Female.png": "other/home/shiny/female/668.png",
    "0592Frillish-Female.png": "other/home/shiny/female/592.png",
    "0593Jellicent-Female.png": "other/home/shiny/female/593.png",
    "0521Unfezant-Female.png": "other/home/shiny/female/521.png",
}

POKEAPI = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"

# Sub-forms whose artwork is missing from the sprites repo, so they fall back to
# the HOME render under the same name.
# Unown F's artwork upstream is a copy of Unown A's.
NO_FORM_ARTWORK = {"arceus-unknown", "unown-f"}

MAX_PX = 160


def _dig(d, *keys):
    for k in keys:
        if not isinstance(d, dict):
            return None
        d = d.get(k)
    return d


def resolve(species, form, gender, variety_json, form_json):
    """The upstream URL for one entry, or None when nothing depicts it.

    `form_json` is None for a variety's headline form, which is what the
    variety's artwork depicts; genuine sub-forms pass their own record.
    """
    if (species, form, gender) in OVERRIDES:
        return BULBAPEDIA + OVERRIDES[(species, form, gender)]

    sprites = variety_json.get("sprites", {})
    candidates = []
    if gender == "F":
        candidates += [_dig(sprites, "other", "home", "front_female"), sprites.get("front_female")]
    if gender == "M" and (species, form, "F") not in OVERRIDES:
        candidates.append(_dig(sprites, "other", "home", "front_default"))
    pixel = form_json and _dig(form_json, "sprites", "front_default")
    if pixel:
        kind = "home" if form in NO_FORM_ARTWORK else "official-artwork"
        candidates.append(pixel.replace("/sprites/pokemon/", f"/sprites/pokemon/other/{kind}/"))
    candidates += [
        _dig(sprites, "other", "official-artwork", "front_default"),
        _dig(sprites, "other", "home", "front_default"),
        sprites.get("front_default"),
    ]
    return next((url for url in candidates if url), None)


def archived(name, crop=None):
    """The URL of a Bulbagarden Archives file, such as a HOME back view, with the
    box to keep of it as a fragment."""
    digest = hashlib.md5(name.encode()).hexdigest()
    fragment = "#crop=" + ",".join(map(str, crop)) if crop else ""
    return f"{ARCHIVE}{digest[0]}/{digest[:2]}/{name}{fragment}"


def shiny(url):
    """The shiny counterpart of a URL `resolve` returned. The sprites repo keeps
    each kind's shiny set in a `shiny/` folder beside it, under the same name."""
    if url.startswith(BULBAPEDIA):
        return POKEAPI + SHINY_OVERRIDES[url.removeprefix(BULBAPEDIA)]
    for kind in ("/other/official-artwork/", "/other/home/", "/sprites/pokemon/"):
        if kind in url:
            return url.replace(kind, kind + "shiny/", 1)
    raise ValueError(url)


def local_path(url):
    """The path the app serves an upstream URL's copy from."""
    if url.startswith(BULBAPEDIA):
        stem = "bulbapedia-" + url.removeprefix(BULBAPEDIA)
    elif url.startswith(ARCHIVE):
        stem = "bulbapedia-" + url.split("#", 1)[0].rsplit("/", 1)[1]
    else:
        stem = url.split("/sprites/pokemon/", 1)[1].replace("/", "-")
    return "/sprites/" + stem.rsplit(".", 1)[0] + ".webp"


def shiny_path(url):
    """Where the shiny copy of a normal URL's picture is served from."""
    return "/sprites/shiny/" + local_path(url).removeprefix("/sprites/")


def _download(url, attempts=4):
    for attempt in range(attempts):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            # A busy CDN can answer 200 with an error page.
            if not data.startswith(b"\x89PNG"):
                raise ValueError(f"not a PNG ({len(data)} bytes)")
            return data
        except Exception:
            if attempt == attempts - 1:
                raise
            time.sleep(2**attempt + random.random())


def _open(url):
    from PIL import Image, ImageFile

    # The Alcremie PNGs carry a colour-profile chunk with a bad CRC, which
    # browsers ignore and Pillow rejects. The pixels are intact.
    ImageFile.LOAD_TRUNCATED_IMAGES = True
    return Image.open(io.BytesIO(_download(url))).convert("RGBA")


def _match_base(im, base):
    """`im` redrawn at the size and position of the figure in `base`."""
    from PIL import Image

    figure, box = im.crop(im.getbbox()), base.getbbox()
    scale = max(box[2] - box[0], box[3] - box[1]) / max(figure.size)
    figure = figure.resize(
        (round(figure.width * scale), round(figure.height * scale)), Image.LANCZOS
    )
    out = Image.new("RGBA", base.size)
    out.alpha_composite(
        figure, ((box[0] + box[2] - figure.width) // 2, (box[1] + box[3] - figure.height) // 2)
    )
    return out


def _fetch(url, dest):
    from PIL import Image

    url, _, crop = url.partition("#crop=")
    im = _open(url)
    if crop:
        im = im.crop(tuple(int(n) for n in crop.split(",")))
    elif url.startswith(ARCHIVE):
        im = im.crop(im.getbbox())
    # A cosmetic form's artwork (669-yellow) is cropped to the edges, while the
    # species' own (669) has a margin, so the form would draw larger beside it.
    form_art = re.search(r"/official-artwork/(shiny/)?(\d+)-[^/]+\.png$", url)
    if form_art:
        base = f"/official-artwork/{form_art[1] or ''}{form_art[2]}.png"
        im = _match_base(im, _open(url[: form_art.start()] + base))
    if im.width > MAX_PX or im.height > MAX_PX:
        im.thumbnail((MAX_PX, MAX_PX), Image.LANCZOS)
        im.save(dest, "WEBP", quality=82, method=6)
    else:
        # Pixel art stays at native size, lossless.
        im.save(dest, "WEBP", lossless=True, method=6)


def sync(sources):
    """Make web/public/sprites hold exactly the files in `sources`.

    `sources` maps each local path to its upstream URL. Returns (fetched,
    removed) counts; raises if any download fails, before anything is removed.
    """
    (SPRITE_DIR / "shiny").mkdir(parents=True, exist_ok=True)
    wanted = {path.removeprefix("/sprites/"): url for path, url in sources.items()}
    todo = [
        (url, SPRITE_DIR / name) for name, url in wanted.items() if not (SPRITE_DIR / name).exists()
    ]

    failed = []
    # Three workers: gentle on the hosts, which is the point of a local copy.
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        futures = {pool.submit(_fetch, url, dest): url for url, dest in todo}
        for future in concurrent.futures.as_completed(futures):
            try:
                future.result()
            except Exception as exc:  # noqa: BLE001 - reported together below
                failed.append(f"{futures[future]}: {exc}")
    if failed:
        raise RuntimeError("sprite downloads failed:\n  " + "\n  ".join(failed))

    orphans = [
        p for p in SPRITE_DIR.rglob("*.webp") if p.relative_to(SPRITE_DIR).as_posix() not in wanted
    ]
    for p in orphans:
        p.unlink()
    return len(todo), len(orphans)

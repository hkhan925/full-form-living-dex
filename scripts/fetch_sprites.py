"""Download every sprite the layouts reference and store it locally.

Hotlinking meant hitting a public host on every render, which is inconsiderate and
leaves the app useless offline. Mirroring the files as served is not an option
either - the artwork is 475x475 PNG and the full set is ~173 MB.

The UI never draws a sprite larger than ~90px (box cells are 49-84px, group icons
46px), so artwork is downscaled to 160px - still 2x the largest rendered size - and
encoded as WebP. That is ~9 MB for the whole set.

Small pixel sprites are left at native size and encoded losslessly; upscaling them
would only blur pixel art.

Run after any catalogue rebuild:  python scripts/fetch_sprites.py
"""

import concurrent.futures
import glob
import io
import json
import os
import random
import sys
import time
import urllib.request

from PIL import Image, ImageFile

# 87 of the upstream sprites (the Alcremie set) carry an iCCP colour-profile
# chunk with a bad CRC. Browsers ignore checksum failures on ancillary chunks,
# so the corruption has gone unnoticed there, but Pillow rejects the whole file.
# This makes it skip CRC checks on ancillary chunks - the pixel data is intact,
# and the profile is discarded by the WebP re-encode regardless.
ImageFile.LOAD_TRUNCATED_IMAGES = True

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))

from livingdex.overrides import FILE_PATH  # noqa: E402

CATALOGS = os.path.join(ROOT, "data", "catalog")
OUT_DIR = os.path.join(ROOT, "web", "public", "sprites")
PUBLIC_PREFIX = "/sprites"

MARKER = "/sprites/pokemon/"
# Named rather than anonymous: Bulbapedia serves the override files and asks
# that a client say what it is.
USER_AGENT = "livingdex/0.1 (full-form-living-dex; personal living dex project)"
MAX_PX = 160
QUALITY = 82
# Deliberately gentle. The whole point of storing these locally is to stop
# leaning on a public host, so the one-off fetch should not hammer it either.
WORKERS = 3
ATTEMPTS = 4
PNG_MAGIC = bytes.fromhex("89504e470d0a1a0a")


def local_name(url):
    """Flatten the path under sprites/pokemon/ into one collision-free filename."""
    if url.startswith(FILE_PATH):
        # A Bulbapedia title is already unique and already leads with the dex
        # number; the prefix only keeps it out of the upstream namespace.
        stem = url[len(FILE_PATH):].rsplit(".", 1)[0]
        return "bulbapedia-" + stem + ".webp"
    tail = url.split(MARKER, 1)[1]
    return tail.rsplit(".", 1)[0].replace("/", "-") + ".webp"


def source_url(entry):
    """The upstream URL, whether or not this layout has been rewritten already."""
    return entry.get("sprite_source") or entry["sprite_url"]


def download(url):
    """Fetch with retries. A busy CDN can answer with a short body or an error
    page, which Pillow reports only as an unidentifiable image - so the bytes
    are checked here, where a retry is still possible."""
    last = None
    for attempt in range(ATTEMPTS):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            if not data.startswith(PNG_MAGIC):
                raise ValueError(f"not a PNG ({len(data)} bytes)")
            return data
        except Exception as exc:
            last = exc
            if attempt < ATTEMPTS - 1:
                time.sleep(2 ** attempt + random.random())
    raise last


def fetch_one(url, path):
    data = download(url)
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    if im.width > MAX_PX:
        im = im.resize((MAX_PX, MAX_PX), Image.LANCZOS)
        im.save(path, "WEBP", quality=QUALITY, method=6)
    else:
        # Pixel art: keep native size, lossless, no resampling artefacts.
        im.save(path, "WEBP", lossless=True, method=6)
    return os.path.getsize(path)


def main():
    paths = sorted(glob.glob(os.path.join(CATALOGS, "*.json")))
    if not paths:
        sys.exit("no catalogues found - run `livingdex <game> --save` first")

    catalogs = {p: json.load(open(p, encoding="utf-8")) for p in paths}

    wanted = {}
    for catalog in catalogs.values():
        for e in catalog["entries"]:
            url = source_url(e)
            wanted[url] = local_name(url)

    os.makedirs(OUT_DIR, exist_ok=True)
    todo = [(u, n) for u, n in wanted.items()
            if not os.path.exists(os.path.join(OUT_DIR, n))]

    print(f"{len(wanted)} distinct sprites referenced; {len(todo)} to fetch")

    failed = []
    if todo:
        done = 0
        with concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
            futures = {
                pool.submit(fetch_one, u, os.path.join(OUT_DIR, n)): u
                for u, n in todo
            }
            for fut in concurrent.futures.as_completed(futures):
                url = futures[fut]
                try:
                    fut.result()
                except Exception as exc:
                    failed.append((url, exc))
                done += 1
                if done % 200 == 0:
                    print(f"  {done}/{len(todo)}")

    for url, exc in failed:
        print(f"  FAILED {url}: {exc}")
    if failed:
        sys.exit(f"{len(failed)} sprites could not be fetched; catalogues unchanged")

    # Point the catalogues at the local copies, keeping the upstream URL so the
    # fetch stays re-runnable and the origin of every file is auditable.
    for path, catalog in catalogs.items():
        for e in catalog["entries"]:
            url = source_url(e)
            e["sprite_source"] = url
            e["sprite_url"] = f"{PUBLIC_PREFIX}/{wanted[url]}"
        with open(path, "w", encoding="utf-8") as f:
            json.dump(catalog, f, indent=2)

    # Drop files nothing points at any more - a rule change can move an entry
    # from one sprite to another, and stale files would otherwise accumulate.
    keep = set(wanted.values())
    orphans = [n for n in os.listdir(OUT_DIR)
               if n.endswith(".webp") and n not in keep]
    for name in orphans:
        os.remove(os.path.join(OUT_DIR, name))
    if orphans:
        print(f"removed {len(orphans)} orphaned sprite(s)")

    total = sum(os.path.getsize(os.path.join(OUT_DIR, n)) for n in set(wanted.values()))
    print(f"{len(set(wanted.values()))} files in web/public/sprites ({total / 1e6:.1f} MB)")
    print(f"rewrote {len(catalogs)} catalogues to {PUBLIC_PREFIX}/...")


if __name__ == "__main__":
    main()

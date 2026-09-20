import { useState } from "react";
import type { Entry } from "../types";

interface Props {
  entry: Entry;
  className?: string;
  alt?: string;
  /** For a list long enough to run off the bottom of its own panel. */
  lazy?: boolean;
}

/**
 * Sprites are served from web/public/sprites so the app never calls out to a
 * public host at render time, and works offline.
 *
 * `sprite_source` is the upstream URL, kept as a fallback: rebuilding the
 * layouts writes remote URLs back, and if someone forgets to re-run
 * scripts/fetch_sprites.py the local file will be missing. Falling back beats
 * a grid of broken images.
 *
 * The src is derived from props rather than held in state. Box cells are keyed
 * by slot, so React reuses these instances as you page between boxes - state
 * initialised from a prop would keep the first box's sprite forever. Only the
 * failure is remembered, and it is remembered *by URL* so it stops applying the
 * moment a different entry occupies the slot.
 *
 * That same reuse is why loading is eager unless a caller asks otherwise. A
 * deferred load leaves the element showing the sprite it had a moment ago, and
 * the sprite it had a moment ago is the slot's previous occupant: page a box
 * and you can sit looking at thirty Pokemon from the box you just left, under
 * the right slot numbers and the right gender marks. A box holds thirty cells
 * and all thirty are on screen, so there was never anything to defer for.
 */
export function Sprite({ entry, className, alt, lazy }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const useFallback = failedUrl === entry.sprite_url && !!entry.sprite_source;
  const src = useFallback ? entry.sprite_source! : entry.sprite_url;

  return (
    <img
      className={className}
      src={src}
      alt={alt ?? entry.display_name}
      loading={lazy ? "lazy" : "eager"}
      onError={() => {
        if (!useFallback) setFailedUrl(entry.sprite_url);
      }}
    />
  );
}

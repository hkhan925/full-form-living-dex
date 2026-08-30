import { useState } from "react";
import type { Entry } from "../types";

interface Props {
  entry: Entry;
  className?: string;
  alt?: string;
}

/**
 * Sprites are served from web/public/sprites so the app never calls out to a
 * public host at render time, and works offline.
 *
 * `sprite_source` is the upstream URL, kept as a fallback: rebuilding the
 * layouts writes remote URLs back, and if someone forgets to re-run
 * scripts/fetch_sprites.py the local file will be missing. Falling back beats
 * a grid of broken images.
 */
export function Sprite({ entry, className, alt }: Props) {
  const [src, setSrc] = useState(entry.sprite_url);

  return (
    <img
      className={className}
      src={src}
      alt={alt ?? entry.display_name}
      loading="lazy"
      onError={() => {
        if (entry.sprite_source && src !== entry.sprite_source) {
          setSrc(entry.sprite_source);
        }
      }}
    />
  );
}

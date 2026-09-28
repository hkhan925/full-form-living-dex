import type { Entry } from "../catalog";

interface Props {
  entry: Entry;
  className?: string;
  alt?: string;
  /** Only for lists that run off screen. A reused box cell must load eagerly,
   * or it shows the previous box's sprite until the new one arrives. */
  lazy?: boolean;
}

export function Sprite({ entry, className, alt, lazy }: Props) {
  return (
    <img
      className={className}
      src={entry.sprite}
      alt={alt ?? entry.display_name}
      loading={lazy ? "lazy" : "eager"}
    />
  );
}

import { type CSSProperties, createContext, useContext, useRef } from "react";
import type { Entry } from "../catalog";
import { useSprite } from "../sprites";

/** Whether sprites show their shiny artwork. */
export const Shiny = createContext(false);

// Holds the sprite's box while its bucket loads, so a reused box cell never
// shows the previous box's sprite in the meantime.
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

interface PictureProps {
  className?: string;
  alt?: string;
  /** Only for lists that run off screen: the picture's bucket loads once it
   * nears the viewport. */
  lazy?: boolean;
  style?: CSSProperties;
}

/** A picture from a catalogue, by the path it names ("/sprites/…"). */
export function Picture({ path, className, alt, lazy, style }: PictureProps & { path: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const src = useSprite(path, lazy ? ref : undefined);
  return (
    <img
      ref={ref}
      className={className}
      src={src ?? BLANK}
      alt={alt}
      loading={lazy ? "lazy" : "eager"}
      style={style}
    />
  );
}

export function Sprite({ entry, alt, ...props }: PictureProps & { entry: Entry }) {
  const shiny = useContext(Shiny);
  return (
    <Picture path={shiny ? entry.shiny : entry.sprite} alt={alt ?? entry.display_name} {...props} />
  );
}

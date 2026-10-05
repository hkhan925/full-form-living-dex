import { type CSSProperties, createContext, useContext } from "react";
import type { Entry } from "../catalog";

/** Whether sprites show their shiny artwork. */
export const Shiny = createContext(false);

interface Props {
  entry: Entry;
  className?: string;
  alt?: string;
  /** Only for lists that run off screen. A reused box cell must load eagerly,
   * or it shows the previous box's sprite until the new one arrives. */
  lazy?: boolean;
  style?: CSSProperties;
}

export function Sprite({ entry, className, alt, lazy, style }: Props) {
  const shiny = useContext(Shiny);
  return (
    <img
      className={className}
      src={shiny ? entry.shiny : entry.sprite}
      alt={alt ?? entry.display_name}
      loading={lazy ? "lazy" : "eager"}
      style={style}
    />
  );
}

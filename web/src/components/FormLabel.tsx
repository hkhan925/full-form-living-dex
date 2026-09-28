import { labelParts } from "../format";

interface Props {
  label: string;
  className?: string;
}

/** A form label as the catalogue spells it, with the gender part coloured. */
export function FormLabel({ label, className }: Props) {
  return (
    <span className={className}>
      {labelParts(label).map((part, i) => (
        <span key={i}>
          {i > 0 && ", "}
          {part.gender ? (
            <span className={`gender gender--${part.gender.toLowerCase()}`}>
              {part.text}
            </span>
          ) : (
            part.text
          )}
        </span>
      ))}
    </span>
  );
}

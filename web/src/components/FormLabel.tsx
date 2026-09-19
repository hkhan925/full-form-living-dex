import { labelParts } from "../format";

interface Props {
  label: string;
  className?: string;
}

/**
 * A form label with its gender part coloured.
 *
 * The wording is left exactly as the catalogue spells it - "Female" where the
 * sexes are separate forms, "♀" where they are a flag on one - because those
 * are different facts about the Pokemon and flattening them would lose that.
 * Only the colour is added, and only to the part that earns it.
 */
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

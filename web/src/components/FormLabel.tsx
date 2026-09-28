import { labelParts } from "../format";

interface Props {
  label: string;
  className?: string;
}

/** A form label with the gender part coloured, which sets it apart without a comma: "Hisuian ♀". */
export function FormLabel({ label, className }: Props) {
  return (
    <span className={className}>
      {labelParts(label).map((part, i) => (
        <span key={i}>
          {i > 0 && (part.gender ? " " : ", ")}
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

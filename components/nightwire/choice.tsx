import { part } from "./part";

type ChoiceProps<T extends string> = {
  legend: string;
  name: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
};

/** One of a few, as joined 44px segments over native radio buttons. */
export function Choice<T extends string>({ legend, name, options, labels, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold">{legend}</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {options.map((option) => (
          <label
            key={option}
            {...part(
              "option",
              "flex cursor-pointer items-center justify-center text-center text-sm text-muted-foreground transition-colors duration-200 [--fill:var(--surface)] [--line:var(--border)] hover:text-foreground hover:[--fill:var(--muted)] active:[--fill:var(--muted)] has-checked:text-foreground has-checked:[--line-width:2px] has-checked:[--line:var(--signal)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {labels[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

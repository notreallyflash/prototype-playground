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
            className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-2 text-center text-sm text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground active:bg-muted has-checked:border-signal has-checked:text-foreground has-checked:shadow-[inset_0_0_0_1px_var(--signal)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal"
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

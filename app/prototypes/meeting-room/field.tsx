import { Icon } from "./icons";
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

// 16px text on small screens: mobile Safari zooms into any field smaller than that.
const CONTROL =
  // The scroll margins keep a focused field's label and messages in view with it.
  "block w-full scroll-mt-9 scroll-mb-12 rounded-md border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground hover:border-(--booked-edge) disabled:bg-background disabled:text-muted-foreground sm:text-sm";

function borderFor(error?: string) {
  return error ? "border-destructive" : "border-input";
}

interface Common {
  label: string;
  error?: string;
  hint?: string;
  /** Shown after the label, e.g. "optional". */
  note?: string;
}

function Frame({
  id,
  label,
  note,
  error,
  hint,
  children,
}: Common & { id: string; children: ReactNode }) {
  return (
    <div data-field className="scroll-my-3">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
        {note && <span className="ml-1 font-normal text-muted-foreground">({note})</span>}
      </label>
      {children}
      {/* The hint stays when there is an error: it says what the field is for (who can
          see a title, how many people a room holds), which matters most at that moment. */}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

/** The error first, so it is read out first, then the hint. */
function describedBy(id: string, error?: string, hint?: string) {
  const ids = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export function TextField({
  label,
  error,
  hint,
  note,
  className = "",
  ...rest
}: Common & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Frame id={id} label={label} note={note} error={error} hint={hint}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${CONTROL} h-11 ${borderFor(error)} ${className}`}
        {...rest}
      />
    </Frame>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  note,
  className = "",
  ...rest
}: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Frame id={id} label={label} note={note} error={error} hint={hint}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${CONTROL} py-2 ${borderFor(error)} ${className}`}
        {...rest}
      />
    </Frame>
  );
}

export function SelectField({
  label,
  error,
  hint,
  note,
  className = "",
  children,
  ...rest
}: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Frame id={id} label={label} note={note} error={error} hint={hint}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`${CONTROL} h-11 appearance-none pr-9 ${borderFor(error)} ${className}`}
          {...rest}
        >
          {children}
        </select>
        <Icon name="chevron-down" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    </Frame>
  );
}


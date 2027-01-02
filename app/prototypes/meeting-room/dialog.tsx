import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons";
import theme from "./theme.module.css";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** The actions, when the content can be long: always in view below it. */
  footer?: ReactNode;
  /** md: 448px, for details and confirmations; lg: 512px, for forms. */
  size?: "md" | "lg";
}

/**
 * Shows a dialog as a modal. showModal() focuses the first focusable element (the close
 * button), which overrides React's autoFocus: focus goes where the dialog asks instead.
 */
function open(dialog: HTMLDialogElement) {
  if (!dialog.open) dialog.showModal();
  dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
}

/**
 * A modal built on the native <dialog>, which keeps keyboard focus inside,
 * makes the rest of the page inert and returns focus to the opener on close.
 * Render it only while it should be open; it opens itself when mounted.
 * Mark the field that should receive focus on opening with `data-autofocus`.
 */
export function Dialog({ title, onClose, children, footer, size = "md" }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, so the cleanup closes the dialog while it is still in the page:
  // only then does the browser return focus to the element that opened it. (A passive
  // effect's cleanup runs after React has removed the dialog, leaving focus on <body>.)
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    open(dialog);
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // The parent closes it, by no longer rendering it. A browser may close it
      // itself on a repeated Escape, without asking: then the parent follows.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        if (event.currentTarget.isConnected && !event.currentTarget.open) onClose();
      }}
      // A click on the dimmed backdrop lands on the dialog element itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      // Never taller than the screen. Only the content between the title and the footer scrolls,
      // so neither can cover a field.
      className={`${theme.dialog} m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl open:flex border border-border bg-card p-0 text-foreground shadow-lg ${
        size === "lg" ? "max-w-lg" : "max-w-md"
      }`}
    >
      <div className="flex shrink-0 items-start justify-between gap-4 px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
          <h2 id={titleId} className="min-w-0 pt-1 text-lg font-semibold break-words">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            // The negative margins let its 44px reach into the dialog's padding.
            className="-my-0.5 -mr-2.5 inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:bg-border sm:-my-1.5 sm:-mr-3.5"
          >
            <Icon name="close" size={18} />
          </button>
      </div>
      {/* The space above the content is room for a focus outline. */}
      <div className={`min-h-0 overflow-y-auto overscroll-contain px-5 pt-1 sm:px-6 ${footer ? "pb-4" : "pb-5 sm:pb-6"}`}>{children}</div>
      {footer && <div className="shrink-0 border-t border-border px-5 py-4 sm:px-6">{footer}</div>}
    </dialog>
  );
}

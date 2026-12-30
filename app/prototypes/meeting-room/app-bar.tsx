import { Brand } from "./brand";
import { VISITOR } from "./data.mjs";
import { Icon } from "./icons";

export type Section = "schedule" | "bookings";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "schedule", label: "Room Schedule" },
  { id: "bookings", label: "My Bookings" },
];

/** Says that nothing here is real. */
function DemoNotice({ className }: { className: string }) {
  return (
    <p data-demo className={`text-[0.8125rem] text-foreground ${className}`}>
      <strong className="font-semibold text-(--primary-strong)">Demo</strong> · Sample data. No real rooms are booked.
    </p>
  );
}

/**
 * Atrium's app bar: its mark, the two sections, and who is booking. It scrolls
 * away, because Trail's header stays. On a phone the sections are a bar at the
 * bottom of the screen, within thumb reach. The demo notice sits in the bar
 * where there is room, and in a slim line under it otherwise.
 */
export function AppBar({ section, onOpen, onReset }: { section: Section; onOpen: (section: Section) => void; onReset?: () => void }) {
  const initials = VISITOR.split(" ").map((name) => name[0]).join("");
  return (
    <>
    <div data-app-bar className="flex h-14 items-center gap-3 border-b border-border bg-card px-4 sm:gap-7 sm:px-6">
      <Brand size={26} />
      <nav
        aria-label="Atrium"
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] sm:static sm:h-auto sm:self-stretch sm:border-0 sm:pb-0"
      >
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-current={section === id ? "page" : undefined}
            onClick={() => onOpen(id)}
            className={`relative flex flex-1 items-center justify-center px-3 font-semibold whitespace-nowrap focus-visible:outline-offset-[-4px] active:bg-muted sm:flex-none ${
              section === id ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
            {section === id && (
              <span aria-hidden="true" className="absolute inset-x-[28%] -top-px h-0.5 rounded-full bg-primary sm:inset-x-3 sm:top-auto sm:-bottom-px" />
            )}
          </button>
        ))}
      </nav>
      <DemoNotice className="ml-auto hidden rounded-full bg-(--clay) px-3 py-1 whitespace-nowrap min-[1100px]:block" />
      <div className="ml-auto flex min-w-0 items-center gap-2.5 min-[1100px]:ml-0">
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            title="Reset demo"
            className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 font-semibold text-muted-foreground hover:bg-muted hover:text-foreground active:bg-border"
          >
            <Icon name="undo" />
            <span className="sr-only sm:not-sr-only">Reset demo</span>
          </button>
        )}
        <span aria-hidden="true" className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-(--clay) text-xs font-bold text-(--primary-strong)">
          {initials}
        </span>
        <span className="min-w-0 max-[899px]:sr-only">
          <span className="block truncate text-[0.8125rem] leading-[1.0625rem] font-medium">
            <span className="sr-only">Booking as </span>
            {VISITOR}
          </span>
        </span>
      </div>
    </div>
    <DemoNotice className="border-b border-border bg-(--clay) px-4 py-1 sm:px-6 min-[1100px]:hidden" />
    </>
  );
}

"use client";

import { useState } from "react";
import { AppBar, type Section } from "./app-bar";
import { MyBookings } from "./my-bookings";
import { ResetDialog } from "./reset-dialog";
import { Schedule } from "./schedule";
import { Toast } from "./toast";
import type { Place } from "./types";
import { useBookings } from "./use-bookings";
import { useNow } from "./use-now";

const START: Place = { day: null, roomId: "meeting-room", view: "day" };

export function MeetingRoom() {
  const now = useNow();
  const store = useBookings();
  const [section, setSection] = useState<Section>("schedule");
  const [place, setPlace] = useState<Place>(START);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  function open(next: Section) {
    setNotice(null);
    setSection(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  /** Opened from inside the other section: focus goes along, to its heading. */
  function goTo(next: Section) {
    open(next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-page-heading]")?.focus({ preventScroll: true }));
  }

  return (
    // Room for the phone's tab bar.
    <div className="pb-20 sm:pb-0">
      <AppBar section={section} onOpen={open} onReset={store.changed ? () => setResetting(true) : undefined} />
      {now === null ? (
        <p role="status" className="px-4 py-16 text-center text-muted-foreground">
          Loading the schedule…
        </p>
      ) : section === "schedule" ? (
        <Schedule store={store} now={now} place={place} onPlace={setPlace} onNotice={setNotice} onShowBookings={() => goTo("bookings")} />
      ) : (
        <MyBookings store={store} now={now} onNotice={setNotice} onShowSchedule={() => goTo("schedule")} />
      )}
      <Toast message={notice} onDismiss={() => setNotice(null)} />
      {resetting && (
        <ResetDialog
          onClose={() => setResetting(false)}
          onReset={() => {
            store.reset();
            setPlace(START);
            setResetting(false);
            setNotice("The demo schedule is back to how it started.");
          }}
        />
      )}
    </div>
  );
}

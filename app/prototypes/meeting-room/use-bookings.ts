import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { refusal, sanitize, UNCHANGED, withBooking, withCancelled } from "./bookings.mjs";
import type { Booking, BookingRequest, DemoState } from "./types";

/** Unique in this browser. Not randomUUID: a phone on a plain HTTP address doesn't have it. */
const newId = () => `mine-${[...crypto.getRandomValues(new Uint8Array(8))].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;

/** The demo schedule with the visitor's changes, kept in this browser. */
export function useBookings() {
  const [state, setState, reset] = usePersistentState<DemoState>("meeting-room:bookings", UNCHANGED, sanitize);
  return {
    state,
    changed: state.added.length > 0 || state.cancelled.length > 0,
    /** Checked again when it is sent: the time may have passed, or been taken in another tab. */
    book(request: BookingRequest): { booking: Booking } | { error: string } {
      const error = refusal(request, state, Date.now());
      if (error) return { error };
      const next = withBooking(state, request, newId());
      setState(next.state);
      return { booking: next.booking };
    },
    cancel: (id: string) => setState(withCancelled(state, id, Date.now())),
    reset,
  };
}

export type BookingStore = ReturnType<typeof useBookings>;

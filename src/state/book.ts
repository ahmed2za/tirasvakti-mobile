import type { AdminBarber, AdminBooking, AdminService } from "../api/types";
import type { Snapshot } from "./snapshot";

export type Load =
  | { status: "loading" }
  | {
      status: "ready";
      barbers: AdminBarber[];
      services: AdminService[];
      bookings: AdminBooking[];
      /** Set when this is the phone's saved copy, shown without a connection. */
      savedAt?: string;
    }
  | { status: "error"; code: string };

export interface BookState {
  /** YYYY-MM-DD in Istanbul. */
  day: string;
  barberId: number | null;
  load: Load;
}

export type BookAction =
  | { type: "day"; day: string }
  /** The shop's date changed while the app was away; `was` is the date it last saw. */
  | { type: "newDay"; was: string; day: string }
  | { type: "barber"; id: number }
  | {
      type: "loaded";
      barbers: AdminBarber[];
      services: AdminService[];
      bookings: AdminBooking[];
    }
  | { type: "failed"; code: string }
  | { type: "offline"; snapshot: Snapshot }
  | { type: "reload" };

export function initialBook(today: string): BookState {
  return { day: today, barberId: null, load: { status: "loading" } };
}

function onShift(barbers: AdminBarber[]): AdminBarber[] {
  return barbers.filter((b) => b.is_active).sort((a, b) => a.position - b.position);
}

export function bookReducer(state: BookState, action: BookAction): BookState {
  switch (action.type) {
    case "day":
      return { ...state, day: action.day, load: { status: "loading" } };
    case "newDay":
      // Only follow "today"; a day the owner picked stays.
      return state.day === action.was
        ? bookReducer(state, { type: "day", day: action.day })
        : state;
    case "barber":
      return { ...state, barberId: action.id };
    case "loaded": {
      const { barbers, services, bookings } = action;
      const shown = onShift(barbers);
      // A barber made inactive on the web since the last load falls back to the first one.
      const keep = shown.some((b) => b.id === state.barberId);
      return {
        ...state,
        barberId: keep ? state.barberId : (shown[0]?.id ?? null),
        load: { status: "ready", barbers, services, bookings },
      };
    }
    case "offline": {
      const { day, savedAt, barbers, services, bookings } = action.snapshot;
      // A copy of another day would show the wrong book as if it were this one.
      if (day !== state.day) return { ...state, load: { status: "error", code: "network" } };
      const loaded = bookReducer(state, { type: "loaded", barbers, services, bookings });
      return { ...loaded, load: { status: "ready", barbers, services, bookings, savedAt } };
    }
    case "failed":
      return { ...state, load: { status: "error", code: action.code } };
    case "reload":
      return { ...state, load: { status: "loading" } };
  }
}

export function activeBarbers(state: BookState): AdminBarber[] {
  return state.load.status === "ready" ? onShift(state.load.barbers) : [];
}

export function visible(state: BookState): { active: AdminBooking[]; cancelled: AdminBooking[] } {
  if (state.load.status !== "ready") return { active: [], cancelled: [] };
  const mine = state.load.bookings
    .filter((b) => b.barber_id === state.barberId)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return {
    active: mine.filter((b) => b.status === "active"),
    cancelled: mine.filter((b) => b.status === "cancelled"),
  };
}

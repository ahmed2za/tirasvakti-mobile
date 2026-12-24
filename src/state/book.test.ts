import { barbers, booking, services } from "../test/data";
import { activeBarbers, bookReducer, initialBook, visible } from "./book";
import type { BookState } from "./book";

const loaded = (state: BookState, bookings = [booking()]) =>
  bookReducer(state, { type: "loaded", barbers, services, bookings });

test("starts loading today with no barber chosen", () => {
  expect(initialBook("2026-12-18")).toEqual({
    day: "2026-12-18",
    barberId: null,
    load: { status: "loading" },
  });
});

test("loaded picks the first active barber by position", () => {
  const state = loaded(initialBook("2026-12-18"));
  expect(state.barberId).toBe(1);
  expect(state.load.status).toBe("ready");
});

test("loaded keeps the chosen barber, or moves on when that barber is gone", () => {
  const chosen = bookReducer(loaded(initialBook("2026-12-18")), { type: "barber", id: 2 });
  expect(loaded(chosen).barberId).toBe(2);
  const gone = bookReducer(chosen, { type: "barber", id: 99 });
  expect(loaded(gone).barberId).toBe(1);
});

test("no barbers at all leaves none chosen", () => {
  const state = bookReducer(initialBook("2026-12-18"), {
    type: "loaded",
    barbers: [],
    services,
    bookings: [],
  });
  expect(state.barberId).toBeNull();
  expect(visible(state)).toEqual({ active: [], cancelled: [] });
});

test("activeBarbers leaves out inactive ones and sorts by position", () => {
  expect(activeBarbers(loaded(initialBook("2026-12-18"))).map((b) => b.name)).toEqual([
    "Ahmet",
    "Mehmet",
  ]);
  expect(activeBarbers(initialBook("2026-12-18"))).toEqual([]);
});

test("changing the day reloads and keeps the barber", () => {
  const ready = bookReducer(loaded(initialBook("2026-12-18")), { type: "barber", id: 2 });
  const next = bookReducer(ready, { type: "day", day: "2026-12-19" });
  expect(next).toEqual({ day: "2026-12-19", barberId: 2, load: { status: "loading" } });
});

test("visible splits active and cancelled for the chosen barber, sorted by start", () => {
  const state = loaded(initialBook("2026-12-18"), [
    booking({ id: "late", start: "2026-12-18T09:00:00Z", end: "2026-12-18T09:30:00Z" }),
    booking({ id: "early" }),
    booking({ id: "gone", status: "cancelled" }),
    booking({ id: "other", barber_id: 2 }),
  ]);
  const { active, cancelled } = visible(state);
  expect(active.map((b) => b.id)).toEqual(["early", "late"]);
  expect(cancelled.map((b) => b.id)).toEqual(["gone"]);
});

test("visible is empty while loading or failed", () => {
  expect(visible(initialBook("2026-12-18"))).toEqual({ active: [], cancelled: [] });
});

test("failed keeps the day and records the code; reload goes back to loading", () => {
  const failed = bookReducer(initialBook("2026-12-18"), { type: "failed", code: "network" });
  expect(failed).toEqual({
    day: "2026-12-18",
    barberId: null,
    load: { status: "error", code: "network" },
  });
  expect(bookReducer(failed, { type: "reload" }).load).toEqual({ status: "loading" });
});

const snapshot = (day: string) => ({
  day,
  savedAt: "2026-12-17T22:00:00.000Z",
  barbers,
  services,
  bookings: [booking()],
});

test("offline shows the saved copy of the same day, read only", () => {
  const state = bookReducer(initialBook("2026-12-18"), {
    type: "offline",
    snapshot: snapshot("2026-12-18"),
  });
  expect(state.load).toEqual({
    status: "ready",
    barbers,
    services,
    bookings: [booking()],
    savedAt: "2026-12-17T22:00:00.000Z",
  });
  expect(state.barberId).toBe(1);
});

test("a saved copy of another day is not shown", () => {
  const state = bookReducer(initialBook("2026-12-18"), {
    type: "offline",
    snapshot: snapshot("2026-12-17"),
  });
  expect(state.load).toEqual({ status: "error", code: "network" });
});

test("a new day moves the book only when it showed the old today", () => {
  const today = loaded(initialBook("2026-12-18"));
  expect(bookReducer(today, { type: "newDay", was: "2026-12-18", day: "2026-12-19" })).toEqual({
    ...today,
    day: "2026-12-19",
    load: { status: "loading" },
  });
  const chosen = loaded(initialBook("2026-12-20"));
  expect(bookReducer(chosen, { type: "newDay", was: "2026-12-18", day: "2026-12-19" })).toBe(
    chosen,
  );
});

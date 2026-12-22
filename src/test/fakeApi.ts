import type { Api, NewEntry } from "../api/client";
import type { AdminBooking } from "../api/types";
import { barbers, booking, services } from "./data";

/** An Api whose methods are jest mocks answering with the shared test data. */
export function fakeApi(bookings: AdminBooking[] = [booking()]) {
  return {
    signIn: jest.fn<Promise<string>, [string, string]>(() => Promise.resolve("tok")),
    signOut: jest.fn<Promise<undefined>, []>(() => Promise.resolve(undefined)),
    barbers: jest.fn(() => Promise.resolve(barbers)),
    services: jest.fn(() => Promise.resolve(services)),
    bookings: jest.fn<Promise<AdminBooking[]>, [string]>(() => Promise.resolve(bookings)),
    add: jest.fn<Promise<AdminBooking>, [NewEntry]>(() =>
      Promise.resolve(booking({ id: "new", source: "owner" })),
    ),
    cancel: jest.fn<Promise<AdminBooking>, [string]>((id) =>
      Promise.resolve(booking({ id, status: "cancelled" })),
    ),
  } satisfies Api;
}

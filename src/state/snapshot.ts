import * as SecureStore from "expo-secure-store";

import type { AdminBarber, AdminBooking, AdminService } from "../api/types";

// Customers' names and phones (KVKK), so encrypted like the token, never AsyncStorage.
const KEY = "tv_today";

/** The last book of the shop's today that loaded, shown when the connection drops. */
export interface Snapshot {
  day: string;
  /** When it loaded, as an ISO instant. */
  savedAt: string;
  barbers: AdminBarber[];
  services: AdminService[];
  bookings: AdminBooking[];
}

export function saveSnapshot(snapshot: Snapshot): Promise<void> {
  return SecureStore.setItemAsync(KEY, JSON.stringify(snapshot));
}

export async function loadSnapshot(): Promise<Snapshot | null> {
  try {
    const text = await SecureStore.getItemAsync(KEY);
    return text === null ? null : (JSON.parse(text) as Snapshot);
  } catch {
    // A damaged copy or a Keystore that cannot be read: no offline book, nothing else breaks.
    return null;
  }
}

export function clearSnapshot(): Promise<void> {
  return SecureStore.deleteItemAsync(KEY);
}

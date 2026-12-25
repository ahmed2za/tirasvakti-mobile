// The Android emulator reaches this computer at 10.0.2.2.
const DEV_URL = "http://10.0.2.2:8000";

/** The server address; a release build must be given one, so it never calls a development server. */
export function apiUrl(fromBuild: string | undefined, dev: boolean): string {
  if (fromBuild !== undefined && fromBuild !== "") return fromBuild;
  if (dev) return DEV_URL;
  throw new Error("EXPO_PUBLIC_API_URL must be set for a release build");
}

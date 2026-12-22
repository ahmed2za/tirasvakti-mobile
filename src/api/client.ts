import type { AdminBarber, AdminBooking, AdminService } from "./types";

const TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`${String(status)} ${code}`);
    this.name = "ApiError";
  }
}

function errorCode(text: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && "error" in parsed) {
      const { error } = parsed;
      if (typeof error === "string") return error;
    }
  } catch {
    // Not JSON, for example a proxy's HTML error page.
  }
  return undefined;
}

export type Api = ReturnType<typeof createApi>;
export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/** What the owner adds from the phone; the server takes a customer's length from the service. */
export type NewEntry = { barber_id: number; start: string } & (
  | { kind: "customer"; service_id: number; name: string; phone: string }
  | { kind: "block"; minutes: number; note: string | null }
);
export function createApi(
  baseUrl: string,
  getToken: () => string | null,
  fetchFn: FetchFn = fetch,
) {
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json" };
    const token = getToken();
    if (token !== null) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    // Without a limit a dead connection leaves the screen loading for minutes.
    const abort = new AbortController();
    const timer = setTimeout(() => {
      abort.abort();
    }, TIMEOUT_MS);
    let response: Response;
    let text: string;
    try {
      response = await fetchFn(baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
      });
      // Headers can arrive and the body still stall, so the limit covers both.
      text = await response.text();
    } catch {
      throw new ApiError(0, "network");
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) {
      throw new ApiError(response.status, errorCode(text) ?? `http_${String(response.status)}`);
    }
    return (text === "" ? undefined : JSON.parse(text)) as T;
  }

  return {
    signIn: async (email: string, password: string) =>
      (await request<{ token: string }>("POST", "/api/admin/tokens", { email, password })).token,
    signOut: () => request<undefined>("POST", "/api/admin/logout", {}),
    barbers: () => request<AdminBarber[]>("GET", "/api/admin/barbers"),
    services: () => request<AdminService[]>("GET", "/api/admin/services"),
    bookings: (day: string) =>
      request<AdminBooking[]>("GET", `/api/admin/bookings?date=${encodeURIComponent(day)}`),
    add: (entry: NewEntry) => request<AdminBooking>("POST", "/api/admin/bookings", entry),
    cancel: (id: string) =>
      request<AdminBooking>("POST", `/api/admin/bookings/${encodeURIComponent(id)}/cancel`, {}),
  };
}

import { ApiError, createApi } from "./client";
import type { FetchFn } from "./client";

function answer(status: number, body: string): Response {
  return new Response(body === "" ? null : body, { status });
}

function fakeFetch(status: number, body: string) {
  return jest.fn<ReturnType<FetchFn>, Parameters<FetchFn>>(() =>
    Promise.resolve(answer(status, body)),
  );
}

function sent(fetchFn: jest.Mock<ReturnType<FetchFn>, Parameters<FetchFn>>) {
  const call = fetchFn.mock.calls[0];
  if (call === undefined) throw new Error("fetch was not called");
  const [url, init] = call;
  return { url, init, headers: new Headers(init.headers) };
}

test("sends the Bearer header when a token exists", async () => {
  const fetchFn = fakeFetch(200, "[]");
  await createApi("http://api.test", () => "tok", fetchFn).barbers();
  const { url, headers } = sent(fetchFn);
  expect(url).toBe("http://api.test/api/admin/barbers");
  expect(headers.get("authorization")).toBe("Bearer tok");
});

test("sends no Authorization header without a token", async () => {
  const fetchFn = fakeFetch(200, "[]");
  await createApi("http://api.test", () => null, fetchFn).barbers();
  expect(sent(fetchFn).headers.has("authorization")).toBe(false);
});

test("signIn posts JSON to /tokens and returns the token", async () => {
  const fetchFn = fakeFetch(200, '{"token":"abc"}');
  const token = await createApi("http://api.test", () => null, fetchFn).signIn("a@b.co", "pw");
  const { url, init, headers } = sent(fetchFn);
  expect(token).toBe("abc");
  expect(url).toBe("http://api.test/api/admin/tokens");
  expect(init.method).toBe("POST");
  expect(headers.get("content-type")).toBe("application/json");
  expect(init.body).toBe('{"email":"a@b.co","password":"pw"}');
});

test("bookings asks for one day and cancel posts an empty JSON body", async () => {
  const fetchFn = fakeFetch(200, "[]");
  const api = createApi("http://api.test", () => "tok", fetchFn);
  await api.bookings("2026-12-18");
  expect(sent(fetchFn).url).toBe("http://api.test/api/admin/bookings?date=2026-12-18");
  fetchFn.mockClear();
  fetchFn.mockResolvedValueOnce(answer(200, '{"id":"b1"}'));
  await api.cancel("b1");
  const { url, init, headers } = sent(fetchFn);
  expect(url).toBe("http://api.test/api/admin/bookings/b1/cancel");
  expect(headers.get("content-type")).toBe("application/json");
  expect(init.body).toBe("{}");
});

test("signOut posts to /logout and accepts an empty 204", async () => {
  const fetchFn = fakeFetch(204, "");
  await expect(
    createApi("http://api.test", () => "tok", fetchFn).signOut(),
  ).resolves.toBeUndefined();
  expect(sent(fetchFn).url).toBe("http://api.test/api/admin/logout");
});

test("services lists the shop's services", async () => {
  const fetchFn = fakeFetch(200, "[]");
  await createApi("http://api.test", () => "tok", fetchFn).services();
  expect(sent(fetchFn).url).toBe("http://api.test/api/admin/services");
});

test("maps the error body to ApiError code", async () => {
  const api = createApi("http://api.test", () => "tok", fakeFetch(401, '{"error":"unauthorized"}'));
  await expect(api.barbers()).rejects.toMatchObject({ status: 401, code: "unauthorized" });
});

test("a non-JSON error gives http_<status>", async () => {
  const api = createApi("http://api.test", () => "tok", fakeFetch(502, "<html>bad gateway</html>"));
  await expect(api.barbers()).rejects.toMatchObject({ status: 502, code: "http_502" });
});

test("a rejected fetch gives network", async () => {
  const fetchFn = jest.fn<ReturnType<FetchFn>, Parameters<FetchFn>>(() =>
    Promise.reject(new TypeError("Network request failed")),
  );
  const error: unknown = await createApi("http://api.test", () => null, fetchFn)
    .barbers()
    .catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 0, code: "network" });
});

test("times out after 10 s", async () => {
  jest.useFakeTimers();
  const fetchFn = jest.fn<ReturnType<FetchFn>, Parameters<FetchFn>>(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
      }),
  );
  const pending = createApi("http://api.test", () => null, fetchFn).barbers();
  jest.advanceTimersByTime(9_999);
  expect(fetchFn.mock.calls[0]?.[1].signal?.aborted).toBe(false);
  jest.advanceTimersByTime(1);
  await expect(pending).rejects.toMatchObject({ code: "network" });
  jest.useRealTimers();
});

test("the 10 s limit also covers reading the body", async () => {
  jest.useFakeTimers();
  const fetchFn = jest.fn<ReturnType<FetchFn>, Parameters<FetchFn>>((_url, init) =>
    Promise.resolve({
      ok: true,
      status: 200,
      // Headers arrived, then the body stalls until the request is aborted.
      text: () =>
        new Promise<string>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            reject(new Error("aborted"));
          });
        }),
    } as unknown as Response),
  );
  const pending = createApi("http://api.test", () => null, fetchFn).barbers();
  const outcome = expect(pending).rejects.toMatchObject({ code: "network" });
  await jest.advanceTimersByTimeAsync(10_000);
  await outcome;
  jest.useRealTimers();
});

test("add posts the new entry and returns what the server saved", async () => {
  const fetchFn = fakeFetch(201, '{"id":"new"}');
  const entry = {
    barber_id: 1,
    start: "2026-12-24T09:00:00+03:00",
    kind: "block",
    minutes: 30,
    note: null,
  } as const;
  const saved = await createApi("http://api.test", () => "tok", fetchFn).add(entry);
  const { url, init } = sent(fetchFn);
  expect(saved).toEqual({ id: "new" });
  expect(url).toBe("http://api.test/api/admin/bookings");
  expect(init.method).toBe("POST");
  expect(init.body).toBe(JSON.stringify(entry));
});

test("a taken slot rejects with its code", async () => {
  const fetchFn = fakeFetch(409, '{"error":"slot_unavailable"}');
  const add = createApi("http://api.test", () => "tok", fetchFn).add({
    barber_id: 1,
    start: "2026-12-24T09:00:00+03:00",
    kind: "customer",
    service_id: 7,
    name: "Ali",
    phone: "0555",
  });
  await expect(add).rejects.toEqual(new ApiError(409, "slot_unavailable"));
});

import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { AppState } from "react-native";
import type { AppStateStatus } from "react-native";

import { ApiError } from "../api/client";
import { clearSnapshot, loadSnapshot, saveSnapshot } from "../state/snapshot";
import { barbers, booking, services } from "../test/data";
import { fakeApi } from "../test/fakeApi";
import { renderIn } from "../test/render";
import { BookScreen } from "./BookScreen";

// 01:30 on 18 December in Istanbul, still the 17th in New York where the tests run.
const NOW = new Date("2026-12-17T22:30:00Z");

beforeEach(async () => {
  await clearSnapshot();
});

async function show(api = fakeApi(), lang: "tr" | "en" = "tr") {
  const onExpired = jest.fn();
  const onSignOut = jest.fn();
  await renderIn(
    <BookScreen api={api} now={() => NOW} onExpired={onExpired} onSignOut={onSignOut} />,
    lang,
  );
  return { api, onExpired, onSignOut };
}

test("shows the Istanbul day and the first barber's entries", async () => {
  const { api } = await show();
  expect(await screen.findByText("Ali Yılmaz")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Cuma, 18 Aralık" })).toBeOnTheScreen();
  expect(api.bookings).toHaveBeenCalledWith("2026-12-18");
  expect(screen.getByText("09:00 - 09:30")).toBeOnTheScreen();
  expect(screen.getByText("Saç kesimi")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Ahmet" })).toBeSelected();
});

test("shows loading until the answers arrive", async () => {
  const api = fakeApi();
  api.bookings.mockReturnValue(new Promise(() => undefined));
  await show(api);
  expect(screen.getByLabelText("Yükleniyor")).toBeOnTheScreen();
});

test("a break reads Mola", async () => {
  await show(
    fakeApi([
      booking({ kind: "block", customer_name: null, customer_phone: null, service_id: null }),
    ]),
  );
  expect(await screen.findByText("Mola")).toBeOnTheScreen();
});

test("an empty day says so", async () => {
  await show(fakeApi([]));
  expect(await screen.findByText("Bu gün için kayıt yok.")).toBeOnTheScreen();
});

test("a shop with no barbers says where to add them", async () => {
  const api = fakeApi([]);
  api.barbers.mockResolvedValue([]);
  await show(api);
  expect(
    await screen.findByText(
      "Henüz berber yok. Berberleri web sitesindeki Ayarlar sayfasından ekleyin.",
    ),
  ).toBeOnTheScreen();
});

test("an error offers a retry that reloads", async () => {
  const api = fakeApi();
  api.bookings.mockRejectedValueOnce(new ApiError(0, "network"));
  await show(api);
  expect(
    await screen.findByText("Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Tekrar dene" }));
  expect(await screen.findByText("Ali Yılmaz")).toBeOnTheScreen();
});

test("an unexpected failure shows the generic message", async () => {
  const api = fakeApi();
  api.barbers.mockRejectedValueOnce(new Error("boom"));
  await show(api);
  expect(await screen.findByText("Bir sorun oldu. Biraz sonra tekrar deneyin.")).toBeOnTheScreen();
});

test("previous, next and today move the day and refetch", async () => {
  const { api } = await show();
  await screen.findByText("Ali Yılmaz");
  await fireEvent.press(screen.getByRole("button", { name: "Sonraki gün" }));
  expect(await screen.findByRole("header", { name: "Cumartesi, 19 Aralık" })).toBeOnTheScreen();
  expect(api.bookings).toHaveBeenLastCalledWith("2026-12-19");
  await fireEvent.press(screen.getByRole("button", { name: "Önceki gün" }));
  await fireEvent.press(screen.getByRole("button", { name: "Önceki gün" }));
  expect(api.bookings).toHaveBeenLastCalledWith("2026-12-17");
  await fireEvent.press(screen.getByRole("button", { name: "Bugün" }));
  expect(api.bookings).toHaveBeenLastCalledWith("2026-12-18");
  await screen.findByText("Ali Yılmaz");
});

test("picking another barber shows only theirs", async () => {
  await show(fakeApi([booking(), booking({ id: "b2", barber_id: 2, customer_name: "Veli Kaya" })]));
  await screen.findByText("Ali Yılmaz");
  expect(screen.queryByText("Veli Kaya")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Mehmet" }));
  expect(screen.getByText("Veli Kaya")).toBeOnTheScreen();
  expect(screen.queryByText("Ali Yılmaz")).toBeNull();
});

test("cancelled entries are listed apart under a toggle", async () => {
  await show(
    fakeApi([booking(), booking({ id: "b2", status: "cancelled", customer_name: "Veli Kaya" })]),
  );
  await screen.findByText("Ali Yılmaz");
  expect(screen.queryByText("Veli Kaya")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "İptal edilenler (1)" }));
  const row = screen.getByText("Veli Kaya");
  expect(row).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: /Veli Kaya/ })).toHaveAccessibleName(/İptal edildi/);
});

test("an expired session calls onExpired", async () => {
  const api = fakeApi();
  api.barbers.mockRejectedValue(new ApiError(401, "unauthorized"));
  const { onExpired } = await show(api);
  await waitFor(() => {
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});

test("sign out is a button", async () => {
  const { onSignOut } = await show();
  await screen.findByText("Ali Yılmaz");
  await fireEvent.press(screen.getByRole("button", { name: "Çıkış" }));
  expect(onSignOut).toHaveBeenCalledTimes(1);
});

test("rows read well to a screen reader, in English too", async () => {
  await show(fakeApi(), "en");
  const row = await screen.findByRole("button", { name: /Ali Yılmaz/ });
  expect(row).toHaveAccessibleName("09:00 to 09:30, Ali Yılmaz, Haircut");
  expect(within(row).getByText("Haircut")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Friday, 18 December" })).toBeOnTheScreen();
});

test("pressing an entry opens it, and cancelling reloads the day", async () => {
  const { api } = await show();
  await fireEvent.press(await screen.findByRole("button", { name: /Ali Yılmaz/ }));
  await fireEvent.press(screen.getByRole("button", { name: "Kaydı iptal et" }));
  await fireEvent.press(screen.getByRole("button", { name: "Evet, iptal et" }));
  expect(api.cancel).toHaveBeenCalledWith("b1");
  await waitFor(() => {
    expect(api.bookings).toHaveBeenCalledTimes(2);
  });
  expect(screen.queryByRole("button", { name: "Evet, iptal et" })).toBeNull();
});

test("a new entry is saved for the shown barber and the day reloads", async () => {
  const { api } = await show();
  await fireEvent.press(await screen.findByRole("button", { name: "Yeni kayıt" }));
  // 01:30 now, before the shop's first time, so the form starts at 06:00.
  expect(screen.getByLabelText("Saat: 06:00")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Mola" }));
  await fireEvent.press(screen.getByRole("button", { name: "Kaydet" }));
  await waitFor(() => {
    expect(api.bookings).toHaveBeenCalledTimes(2);
  });
  expect(api.add).toHaveBeenCalledWith(
    expect.objectContaining({ barber_id: 1, start: "2026-12-18T06:00:00+03:00", kind: "block" }),
  );
  expect(screen.queryByRole("button", { name: "Kaydet" })).not.toBeOnTheScreen();
});

test("on another day the form starts at 09:00", async () => {
  await show();
  await fireEvent.press(await screen.findByRole("button", { name: "Sonraki gün" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Yeni kayıt" }));
  expect(screen.getByLabelText("Saat: 09:00")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Vazgeç" }));
  expect(screen.queryByRole("button", { name: "Kaydet" })).not.toBeOnTheScreen();
});

test("today's book is kept on the phone, other days are not", async () => {
  await show();
  await screen.findByText("Ali Yılmaz");
  await waitFor(async () => {
    expect((await loadSnapshot())?.day).toBe("2026-12-18");
  });
  await fireEvent.press(screen.getByRole("button", { name: "Sonraki gün" }));
  await screen.findByText("Ali Yılmaz");
  expect((await loadSnapshot())?.day).toBe("2026-12-18");
});

test("without a connection today's saved book is shown read only", async () => {
  await saveSnapshot({
    day: "2026-12-18",
    savedAt: "2026-12-17T22:00:00.000Z",
    barbers,
    services,
    bookings: [booking()],
  });
  const api = fakeApi();
  api.bookings.mockRejectedValueOnce(new ApiError(0, "network"));
  await show(api);
  expect(await screen.findByRole("alert")).toHaveTextContent("Çevrimdışı. Son güncelleme 01:00");
  expect(screen.getByRole("alert")).toHaveProp("accessibilityLiveRegion", "polite");
  expect(screen.queryByRole("button", { name: "Yeni kayıt" })).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: /^09:00 ile 09:30 arası/ }));
  expect(screen.queryByRole("button", { name: "Kaydı iptal et" })).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Kapat" }));
  await fireEvent.press(screen.getByRole("button", { name: "Tekrar dene" }));
  expect(await screen.findByRole("button", { name: "Yeni kayıt" })).toBeOnTheScreen();
  expect(screen.queryByText(/Çevrimdışı/)).not.toBeOnTheScreen();
});

test("without a connection and no copy of that day the error stays", async () => {
  await saveSnapshot({
    day: "2026-12-17",
    savedAt: "2026-12-16T22:00:00.000Z",
    barbers,
    services,
    bookings: [booking()],
  });
  const api = fakeApi();
  api.bookings.mockRejectedValueOnce(new ApiError(0, "network"));
  await show(api);
  expect(await screen.findByRole("alert")).toHaveTextContent("Sunucuya ulaşılamadı.", {
    exact: false,
  });
  expect(screen.getByRole("alert")).toHaveProp("accessibilityLiveRegion", "polite");
  expect(screen.queryByText("Ali Yılmaz")).not.toBeOnTheScreen();
});

function watchAppState() {
  const listeners: ((status: AppStateStatus) => void)[] = [];
  const remove = jest.fn();
  jest.spyOn(AppState, "addEventListener").mockImplementationOnce((_type, listener) => {
    listeners.push(listener);
    return { remove };
  });
  return {
    remove,
    comeBack: () =>
      act(() => {
        for (const listener of listeners) listener("active");
      }),
  };
}

async function showAt(clock: { now: Date }) {
  const api = fakeApi();
  const view = await renderIn(
    <BookScreen api={api} now={() => clock.now} onExpired={jest.fn()} onSignOut={jest.fn()} />,
  );
  return view;
}

test("coming back on a new day shows the new day", async () => {
  const app = watchAppState();
  const clock = { now: NOW };
  const view = await showAt(clock);
  await screen.findByRole("header", { name: "Cuma, 18 Aralık" });
  clock.now = new Date("2026-12-18T22:30:00Z");
  await app.comeBack();
  expect(await screen.findByRole("header", { name: "Cumartesi, 19 Aralık" })).toBeOnTheScreen();
  await view.unmount();
  expect(app.remove).toHaveBeenCalled();
});

test("coming back leaves a day the owner chose", async () => {
  const app = watchAppState();
  const clock = { now: NOW };
  await showAt(clock);
  await fireEvent.press(await screen.findByRole("button", { name: "Sonraki gün" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Sonraki gün" }));
  await screen.findByRole("header", { name: "Pazar, 20 Aralık" });
  clock.now = new Date("2026-12-18T22:30:00Z");
  await app.comeBack();
  expect(screen.getByRole("header", { name: "Pazar, 20 Aralık" })).toBeOnTheScreen();
});

test("the new entry sheet closes with Cancel in English", async () => {
  await show(fakeApi(), "en");
  await fireEvent.press(await screen.findByRole("button", { name: "New entry" }));
  expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Keep" })).toBeNull();
});

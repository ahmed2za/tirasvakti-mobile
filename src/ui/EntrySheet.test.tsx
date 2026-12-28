import { fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { ApiError } from "../api/client";
import { booking, services } from "../test/data";
import { fakeApi } from "../test/fakeApi";
import { renderIn } from "../test/render";
import { EntrySheet } from "./EntrySheet";

async function open(entry = booking(), api = fakeApi()) {
  const onClose = jest.fn<undefined, [boolean]>();
  const onExpired = jest.fn();
  await renderIn(
    <EntrySheet
      entry={entry}
      services={services}
      api={api}
      onClose={onClose}
      onExpired={onExpired}
    />,
  );
  return { api, onClose, onExpired };
}

test("shows the time, customer, service and where it was booked", async () => {
  await open();
  expect(screen.getByText("09:00 - 09:30")).toBeOnTheScreen();
  expect(screen.getByText("Ali Yılmaz")).toBeOnTheScreen();
  expect(screen.getByText("+905551112233")).toBeOnTheScreen();
  expect(screen.getByText("Saç kesimi")).toBeOnTheScreen();
  expect(screen.getByText("İnternetten")).toBeOnTheScreen();
});

test("the call button dials the customer", async () => {
  const dial = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(undefined);
  await open();
  await fireEvent.press(screen.getByRole("button", { name: "+905551112233 numarasını ara" }));
  expect(dial).toHaveBeenCalledWith("tel:+905551112233");
});

test("a break shows no phone and reads Mola", async () => {
  await open(
    booking({
      kind: "block",
      source: "owner",
      customer_name: null,
      customer_phone: null,
      service_id: null,
      note: "Öğle",
    }),
  );
  expect(screen.getByText("Mola")).toBeOnTheScreen();
  expect(screen.getByText("Öğle")).toBeOnTheScreen();
  expect(screen.getByText("Dükkândan")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /numarasını ara/ })).toBeNull();
});

test("cancel asks first, and Vazgeç keeps the entry", async () => {
  const { api } = await open();
  await fireEvent.press(screen.getByRole("button", { name: "Kaydı iptal et" }));
  expect(screen.getByText("Bu kayıt iptal edilsin mi?")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Vazgeç" }));
  expect(api.cancel).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Kaydı iptal et" })).toBeOnTheScreen();
});

test("confirming cancels and closes with a change", async () => {
  const { api, onClose } = await open();
  await fireEvent.press(screen.getByRole("button", { name: "Kaydı iptal et" }));
  await fireEvent.press(screen.getByRole("button", { name: "Evet, iptal et" }));
  expect(api.cancel).toHaveBeenCalledWith("b1");
  expect(onClose).toHaveBeenCalledWith(true);
});

test("an entry gone elsewhere says so, and closing reloads", async () => {
  const api = fakeApi();
  api.cancel.mockRejectedValue(new ApiError(404, "not_found"));
  const { onClose } = await open(booking(), api);
  await fireEvent.press(screen.getByRole("button", { name: "Kaydı iptal et" }));
  await fireEvent.press(screen.getByRole("button", { name: "Evet, iptal et" }));
  expect(await screen.findByText("Bu kayıt artık yok.")).toBeOnTheScreen();
  // There is nothing left to cancel.
  expect(screen.queryByRole("button", { name: "Kaydı iptal et" })).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Kapat" }));
  expect(onClose).toHaveBeenCalledWith(true);
});

test("a network error keeps the sheet open and closing changes nothing", async () => {
  const api = fakeApi();
  api.cancel.mockRejectedValue(new ApiError(0, "network"));
  const { onClose } = await open(booking(), api);
  await fireEvent.press(screen.getByRole("button", { name: "Kaydı iptal et" }));
  await fireEvent.press(screen.getByRole("button", { name: "Evet, iptal et" }));
  expect(
    await screen.findByText("Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin."),
  ).toBeOnTheScreen();
  expect(onClose).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "Kapat" }));
  expect(onClose).toHaveBeenCalledWith(false);
});

test("an expired session calls onExpired", async () => {
  const api = fakeApi();
  api.cancel.mockRejectedValue(new ApiError(401, "unauthorized"));
  const { onExpired } = await open(booking(), api);
  await fireEvent.press(screen.getByRole("button", { name: "Kaydı iptal et" }));
  await fireEvent.press(screen.getByRole("button", { name: "Evet, iptal et" }));
  expect(onExpired).toHaveBeenCalledTimes(1);
});

test("a cancelled entry says so and cannot be cancelled again", async () => {
  await open(booking({ status: "cancelled" }));
  expect(screen.getByText("İptal edildi")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Kaydı iptal et" })).toBeNull();
});

test("a phone that cannot dial says so", async () => {
  jest.spyOn(Linking, "openURL").mockRejectedValueOnce(new Error("no dialer"));
  await open();
  await fireEvent.press(screen.getByRole("button", { name: "+905551112233 numarasını ara" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Arama başlatılamadı.");
  expect(screen.getByRole("alert")).toHaveProp("accessibilityLiveRegion", "polite");
});

test("neither Kapat nor the back button closes the sheet while a cancel is sent", async () => {
  const api = fakeApi();
  api.cancel.mockReturnValue(new Promise(() => undefined));
  const { onClose } = await open(booking(), api);
  await fireEvent(screen.getByRole("header"), "requestClose");
  expect(onClose).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole("button", { name: "Kaydı iptal et" }));
  await fireEvent.press(screen.getByRole("button", { name: "Evet, iptal et" }));
  await fireEvent(screen.getByRole("header"), "requestClose");
  await fireEvent.press(screen.getByRole("button", { name: "Kapat" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

import { fireEvent, screen, waitFor } from "@testing-library/react-native";

import { ApiError } from "../api/client";
import { barbers, services } from "../test/data";
import { fakeApi } from "../test/fakeApi";
import { renderIn } from "../test/render";
import { AddSheet } from "./AddSheet";

const shown = barbers.filter((b) => b.is_active).sort((a, b) => a.position - b.position);

async function open(api = fakeApi(), firstMinutes = 9 * 60) {
  const onClose = jest.fn<undefined, [boolean]>();
  const onExpired = jest.fn();
  await renderIn(
    <AddSheet
      day="2026-12-24"
      barbers={shown}
      services={services}
      barberId={1}
      firstMinutes={firstMinutes}
      api={api}
      onClose={onClose}
      onExpired={onExpired}
    />,
  );
  return { api, onClose, onExpired };
}

async function fillCustomer() {
  await fireEvent.press(screen.getByRole("button", { name: "Saç kesimi" }));
  await fireEvent.changeText(screen.getByLabelText("Ad soyad"), "Ali Yılmaz");
  await fireEvent.changeText(screen.getByLabelText("Telefon"), "0555 111 22 33");
}

async function save() {
  await fireEvent.press(screen.getByRole("button", { name: "Kaydet" }));
}

test("saves a walk-in customer at the shop's time", async () => {
  const { api, onClose } = await open();
  await fillCustomer();
  await save();
  await waitFor(() => {
    expect(onClose).toHaveBeenCalledWith(true);
  });
  expect(api.add).toHaveBeenCalledTimes(1);
  expect(api.add).toHaveBeenCalledWith({
    barber_id: 1,
    start: "2026-12-24T09:00:00+03:00",
    kind: "customer",
    service_id: 7,
    name: "Ali Yılmaz",
    phone: "0555 111 22 33",
  });
});

test("saves a break with its length", async () => {
  const { api } = await open();
  await fireEvent.press(screen.getByRole("button", { name: "Mola" }));
  await fireEvent.press(screen.getByRole("button", { name: "Uzat" }));
  await fireEvent.press(screen.getByRole("button", { name: "Uzat" }));
  await fireEvent.press(screen.getByRole("button", { name: "15 dakika sonra" }));
  expect(screen.getByText("60 dk")).toBeOnTheScreen();
  await save();
  await waitFor(() => {
    expect(api.add).toHaveBeenCalledWith({
      barber_id: 1,
      start: "2026-12-24T09:15:00+03:00",
      kind: "block",
      minutes: 60,
      note: null,
    });
  });
});

test("a break keeps a written note", async () => {
  const { api } = await open();
  await fireEvent.press(screen.getByRole("button", { name: "Mola" }));
  await fireEvent.changeText(screen.getByLabelText("Not (isteğe bağlı)"), "  Öğle  ");
  await save();
  await waitFor(() => {
    expect(api.add).toHaveBeenCalledWith(expect.objectContaining({ note: "Öğle" }));
  });
});

test("another barber can be chosen", async () => {
  const { api } = await open();
  await fireEvent.press(screen.getByRole("button", { name: "Mehmet" }));
  await fillCustomer();
  await save();
  await waitFor(() => {
    expect(api.add).toHaveBeenCalledWith(expect.objectContaining({ barber_id: 2 }));
  });
});

test("asks for the missing fields without sending", async () => {
  const { api } = await open();
  await fireEvent.press(screen.getByRole("button", { name: "Saç kesimi" }));
  await save();
  expect(screen.getByRole("alert")).toHaveTextContent("Bir hizmet seçin, adı ve telefonu yazın.");
  expect(api.add).not.toHaveBeenCalled();
});

test.each([
  ["slot_unavailable", "Bu berberin o saatte başka bir kaydı var."],
  ["conflicting_bookings", "Bu berberin o saatte başka bir kaydı var."],
  ["not_found", "Bu kayıt artık yok."],
  ["invalid_input", "Bilgilerden biri geçersiz. Kontrol edip tekrar deneyin."],
])("shows the message for %s and stays open", async (code, message) => {
  const api = fakeApi();
  api.add.mockRejectedValue(new ApiError(409, code));
  const { onClose } = await open(api);
  await fillCustomer();
  await save();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Kaydet" })).toBeEnabled();
});

test("an ended session goes back to sign-in", async () => {
  const api = fakeApi();
  api.add.mockRejectedValue(new ApiError(401, "unauthorized"));
  const { onExpired } = await open(api);
  await fillCustomer();
  await save();
  await waitFor(() => {
    expect(onExpired).toHaveBeenCalled();
  });
});

test("cannot be sent twice while saving", async () => {
  const api = fakeApi();
  api.add.mockReturnValue(new Promise(() => undefined));
  await open(api);
  await fillCustomer();
  await save();
  const saving = screen.getByRole("button", { name: "Kaydediliyor" });
  expect(saving).toBeDisabled();
  await fireEvent.press(saving);
  expect(api.add).toHaveBeenCalledTimes(1);
});

test("the time stays between 06:00 and 23:45", async () => {
  await open(fakeApi(), 6 * 60);
  await fireEvent.press(screen.getByRole("button", { name: "15 dakika önce" }));
  expect(screen.getByText("06:00")).toBeOnTheScreen();
  for (let i = 0; i < 80; i += 1) {
    await fireEvent.press(screen.getByRole("button", { name: "15 dakika sonra" }));
  }
  expect(screen.getByText("23:45")).toBeOnTheScreen();
});

test("a break lasts 15 to 720 minutes", async () => {
  await open();
  await fireEvent.press(screen.getByRole("button", { name: "Mola" }));
  await fireEvent.press(screen.getByRole("button", { name: "Kısalt" }));
  await fireEvent.press(screen.getByRole("button", { name: "Kısalt" }));
  expect(screen.getByText("15 dk")).toBeOnTheScreen();
  for (let i = 0; i < 50; i += 1) {
    await fireEvent.press(screen.getByRole("button", { name: "Uzat" }));
  }
  expect(screen.getByText("720 dk")).toBeOnTheScreen();
});

test("closing without saving reports no change", async () => {
  const { onClose } = await open();
  await fireEvent.press(screen.getByRole("button", { name: "Vazgeç" }));
  expect(onClose).toHaveBeenCalledWith(false);
});

test("the steppers show short text and keep full names for screen readers", async () => {
  await open();
  expect(screen.getByRole("button", { name: "15 dakika önce" })).toHaveTextContent("-15 dk");
  expect(screen.getByRole("button", { name: "15 dakika sonra" })).toHaveTextContent("+15 dk");
  await fireEvent.press(screen.getByRole("button", { name: "Mola" }));
  expect(screen.getByRole("button", { name: "Kısalt" })).toHaveTextContent("-15 dk");
  expect(screen.getByRole("button", { name: "Uzat" })).toHaveTextContent("+15 dk");
});

test("a phone that cannot name Istanbul's offset sends nothing and says so", async () => {
  const { api, onClose } = await open();
  await fillCustomer();
  const spy = jest.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockReturnValue([]);
  try {
    await save();
  } finally {
    spy.mockRestore();
  }
  expect(api.add).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Bir sorun oldu. Biraz sonra tekrar deneyin.",
  );
  expect(onClose).not.toHaveBeenCalled();
});

test("the back button closes the form, but not while it is saving", async () => {
  const api = fakeApi();
  api.add.mockReturnValue(new Promise(() => undefined));
  const { onClose } = await open(api);
  await fillCustomer();
  await fireEvent(screen.getByRole("header"), "requestClose");
  expect(onClose).toHaveBeenCalledTimes(1);
  await save();
  await fireEvent(screen.getByRole("header"), "requestClose");
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("a screen reader speaks the error and the new time", async () => {
  await open();
  await save();
  expect(screen.getByRole("alert")).toHaveProp("accessibilityLiveRegion", "polite");
  await fireEvent.press(screen.getByRole("button", { name: "15 dakika sonra" }));
  expect(screen.getByLabelText("Saat: 09:15")).toHaveProp("accessibilityLiveRegion", "polite");
});

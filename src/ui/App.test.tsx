import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import * as SecureStore from "expo-secure-store";

import { ApiError } from "../api/client";
import { clearToken, loadToken, saveToken } from "../auth/session";
import { clearSnapshot, loadSnapshot, saveSnapshot } from "../state/snapshot";
import { fakeApi } from "../test/fakeApi";
import App, { Root } from "./App";

const NOW = new Date("2026-12-17T22:30:00Z");

beforeEach(async () => {
  await clearToken();
  await clearSnapshot();
});

async function start(api = fakeApi()) {
  await render(<Root makeApi={() => api} now={() => NOW} lang="tr" />);
  return api;
}

test("the real app starts on the sign-in screen", async () => {
  await render(<App />);
  // Jest's locale decides the language here, so look for the field, not its words.
  expect(await screen.findByRole("button", { name: /Giriş yap|Sign in/ })).toBeOnTheScreen();
});

test("without a stored token it shows sign-in, and signing in opens the book", async () => {
  await start();
  await fireEvent.changeText(await screen.findByLabelText("E-posta"), "owner@example.com");
  await fireEvent.changeText(screen.getByLabelText("Şifre"), "a long password");
  await fireEvent.press(screen.getByRole("button", { name: "Giriş yap" }));
  expect(await screen.findByText("Ali Yılmaz")).toBeOnTheScreen();
  expect(await loadToken()).toBe("tok");
});

test("with a stored token it opens the book", async () => {
  await saveToken("stored");
  await start();
  expect(await screen.findByText("Ali Yılmaz")).toBeOnTheScreen();
});

test("an expired session clears the token and asks to sign in again", async () => {
  await saveToken("stored");
  await saveSnapshot({ day: "2026-12-18", savedAt: "", barbers: [], services: [], bookings: [] });
  const api = fakeApi();
  api.barbers.mockRejectedValue(new ApiError(401, "unauthorized"));
  await start(api);
  expect(
    await screen.findByText("Oturumun süresi doldu. Lütfen tekrar giriş yapın."),
  ).toBeOnTheScreen();
  expect(await loadToken()).toBeNull();
  expect(await loadSnapshot()).toBeNull();
});

test("sign out ends the session on the server and the phone", async () => {
  await saveToken("stored");
  const api = await start();
  await screen.findByText("Ali Yılmaz");
  await waitFor(async () => {
    expect(await loadSnapshot()).not.toBeNull();
  });
  await fireEvent.press(screen.getByRole("button", { name: "Çıkış" }));
  expect(await screen.findByText("Yönetim girişi")).toBeOnTheScreen();
  expect(api.signOut).toHaveBeenCalledTimes(1);
  expect(await loadToken()).toBeNull();
  // The book holds customers' names and phones (KVKK): nothing stays after sign-out.
  expect(await loadSnapshot()).toBeNull();
});

test("sign out offline still forgets the token", async () => {
  await saveToken("stored");
  const api = fakeApi();
  api.signOut.mockRejectedValue(new ApiError(0, "network"));
  await start(api);
  await fireEvent.press(await screen.findByRole("button", { name: "Çıkış" }));
  await waitFor(async () => {
    expect(await loadToken()).toBeNull();
  });
  expect(await screen.findByText("Yönetim girişi")).toBeOnTheScreen();
});

test("sign out does not wait for a server that hangs", async () => {
  await saveToken("stored");
  const api = fakeApi();
  api.signOut.mockReturnValue(new Promise<undefined>(() => undefined));
  await start(api);
  await fireEvent.press(await screen.findByRole("button", { name: "Çıkış" }));
  expect(await screen.findByText("Yönetim girişi")).toBeOnTheScreen();
  expect(await loadToken()).toBeNull();
});

test("a token that cannot be read shows sign-in instead of a blank screen", async () => {
  jest.spyOn(SecureStore, "getItemAsync").mockRejectedValueOnce(new Error("keystore"));
  await start();
  expect(await screen.findByText("Yönetim girişi")).toBeOnTheScreen();
});

// Jest runs on Node; the app's own types only know process.env.
const node = globalThis as unknown as {
  process: {
    on: (event: "unhandledRejection", listener: () => void) => void;
    off: (event: "unhandledRejection", listener: () => void) => void;
  };
};

test("a token that cannot be saved still opens the book", async () => {
  jest.spyOn(SecureStore, "setItemAsync").mockRejectedValueOnce(new Error("keystore"));
  const unhandled = jest.fn();
  node.process.on("unhandledRejection", unhandled);
  try {
    await start();
    await fireEvent.changeText(await screen.findByLabelText("E-posta"), "owner@example.com");
    await fireEvent.changeText(screen.getByLabelText("Şifre"), "a long password");
    await fireEvent.press(screen.getByRole("button", { name: "Giriş yap" }));
    expect(await screen.findByText("Ali Yılmaz")).toBeOnTheScreen();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    node.process.off("unhandledRejection", unhandled);
  }
});

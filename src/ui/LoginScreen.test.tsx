import { fireEvent, screen, waitFor } from "@testing-library/react-native";

import { ApiError } from "../api/client";
import { renderIn } from "../test/render";
import { LoginScreen } from "./LoginScreen";

function setup(signIn: jest.Mock<Promise<string>, [string, string]>, notice?: "login.expired") {
  const onSignedIn = jest.fn<undefined, [string]>();
  return {
    onSignedIn,
    view: renderIn(<LoginScreen api={{ signIn }} onSignedIn={onSignedIn} notice={notice} />),
  };
}

async function fillAndSubmit() {
  await fireEvent.changeText(screen.getByLabelText("E-posta"), "owner@example.com");
  await fireEvent.changeText(screen.getByLabelText("Şifre"), "a long password");
  await fireEvent.press(screen.getByRole("button", { name: "Giriş yap" }));
}

test("signs in and passes the token on", async () => {
  const signIn = jest.fn<Promise<string>, [string, string]>(() => Promise.resolve("tok"));
  const { onSignedIn, view } = setup(signIn);
  await view;
  await fillAndSubmit();
  await waitFor(() => {
    expect(onSignedIn).toHaveBeenCalledWith("tok");
  });
  expect(signIn).toHaveBeenCalledWith("owner@example.com", "a long password");
});

test.each([
  ["invalid_credentials", "E-posta ya da şifre yanlış."],
  ["rate_limited", "Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin."],
  ["network", "Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin."],
])("shows the message for %s", async (code, message) => {
  const signIn = jest.fn<Promise<string>, [string, string]>(() =>
    Promise.reject(new ApiError(code === "network" ? 0 : 401, code)),
  );
  const { onSignedIn, view } = setup(signIn);
  await view;
  await fillAndSubmit();
  expect(await screen.findByText(message)).toBeOnTheScreen();
  expect(screen.getByRole("alert")).toHaveProp("accessibilityLiveRegion", "polite");
  expect(onSignedIn).not.toHaveBeenCalled();
});

test("an unexpected failure shows the generic message", async () => {
  const signIn = jest.fn<Promise<string>, [string, string]>(() =>
    Promise.reject(new Error("boom")),
  );
  const { view } = setup(signIn);
  await view;
  await fillAndSubmit();
  expect(await screen.findByText("Bir sorun oldu. Biraz sonra tekrar deneyin.")).toBeOnTheScreen();
});

test("the button is disabled while sending", async () => {
  const signIn = jest.fn<Promise<string>, [string, string]>(() => new Promise(() => undefined));
  const { view } = setup(signIn);
  await view;
  await fillAndSubmit();
  const busy = await screen.findByRole("button", { name: "Giriş yapılıyor" });
  expect(busy).toBeDisabled();
  await fireEvent.press(busy);
  expect(signIn).toHaveBeenCalledTimes(1);
});

test("does not send with an empty field", async () => {
  const signIn = jest.fn<Promise<string>, [string, string]>(() => Promise.resolve("tok"));
  const { view } = setup(signIn);
  await view;
  await fireEvent.press(screen.getByRole("button", { name: "Giriş yap" }));
  expect(signIn).not.toHaveBeenCalled();
});

test("shows the expiry notice and the fields are set up for sign-in", async () => {
  const signIn = jest.fn<Promise<string>, [string, string]>();
  const { view } = setup(signIn, "login.expired");
  await view;
  // A screen reader announces it, not only shows it.
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Oturumun süresi doldu. Lütfen tekrar giriş yapın.",
  );
  expect(screen.getByLabelText("Şifre")).toHaveProp("secureTextEntry", true);
  expect(screen.getByLabelText("E-posta")).toHaveProp("autoComplete", "email");
  expect(screen.getByLabelText("Şifre")).toHaveProp("autoComplete", "current-password");
});

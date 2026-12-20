import * as SecureStore from "expo-secure-store";

// Android Keystore or iOS Keychain; never AsyncStorage, which is plain text on disk.
const KEY = "tv_token";

export function loadToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEY);
}

export function saveToken(token: string): Promise<void> {
  return SecureStore.setItemAsync(KEY, token);
}

export function clearToken(): Promise<void> {
  return SecureStore.deleteItemAsync(KEY);
}

import { Fraunces_600SemiBold, useFonts } from "@expo-google-fonts/fraunces";
import { SourceSans3_400Regular, SourceSans3_600SemiBold } from "@expo-google-fonts/source-sans-3";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { createApi } from "../api/client";
import type { Api } from "../api/client";
import { clearToken, loadToken, saveToken } from "../auth/session";
import { apiUrl } from "../config";
import { LangProvider, langOf } from "../i18n";
import type { Lang, MessageKey } from "../i18n";
import { clearSnapshot } from "../state/snapshot";
import { BookScreen } from "./BookScreen";
import { LoginScreen } from "./LoginScreen";
import { colors } from "./theme";

const API_URL = apiUrl(process.env.EXPO_PUBLIC_API_URL, __DEV__);

interface RootProps {
  makeApi: (getToken: () => string | null) => Api;
  now: () => Date;
  lang: Lang;
}

export function Root({ makeApi, now, lang }: RootProps) {
  // undefined while the stored token is being read.
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [notice, setNotice] = useState<MessageKey | undefined>(undefined);
  // The api reads the token from here; it is set before the screen that needs it renders.
  const tokenRef = useRef<string | null>(null);
  // eslint-disable-next-line react-hooks/refs -- the getter runs on each request, not during render
  const api = useMemo(() => makeApi(() => tokenRef.current), [makeApi]);

  const use = useCallback((next: string | null) => {
    tokenRef.current = next;
    setToken(next);
  }, []);

  useEffect(() => {
    // A Keystore that cannot be read (its key was reset) means signing in again.
    void loadToken()
      .catch(() => null)
      .then(use);
  }, [use]);

  const signedIn = useCallback(
    (next: string) => {
      setNotice(undefined);
      use(next);
      // Not saved means signing in again after a restart; this session still works.
      saveToken(next).catch(() => undefined);
    },
    [use],
  );

  const expired = useCallback(() => {
    setNotice("login.expired");
    use(null);
    void clearToken();
    void clearSnapshot();
  }, [use]);

  const signOut = useCallback(() => {
    // The request has read the token already; the phone forgets it now, whatever the server does.
    const done = api.signOut();
    use(null);
    void clearToken();
    void clearSnapshot();
    done.catch(() => undefined);
  }, [api, use]);

  return (
    <LangProvider lang={lang}>
      <View style={styles.screen}>
        {token === null && <LoginScreen api={api} onSignedIn={signedIn} notice={notice} />}
        {typeof token === "string" && (
          <BookScreen api={api} now={now} onExpired={expired} onSignOut={signOut} />
        )}
        <StatusBar style="dark" />
      </View>
    </LangProvider>
  );
}

const makeApi = (getToken: () => string | null) => createApi(API_URL, getToken);
const now = () => new Date();

export default function App() {
  const [fontsReady] = useFonts({
    Fraunces_600SemiBold,
    SourceSans3_400Regular,
    SourceSans3_600SemiBold,
  });
  if (!fontsReady) return <View style={styles.screen} />;
  return (
    <Root
      makeApi={makeApi}
      now={now}
      lang={langOf(Intl.DateTimeFormat().resolvedOptions().locale)}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
});

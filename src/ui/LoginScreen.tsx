import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ApiError } from "../api/client";
import type { Api } from "../api/client";
import { errorKey, useLang } from "../i18n";
import type { MessageKey } from "../i18n";
import { Button } from "./kit";
import { colors, fonts, space, TOUCH } from "./theme";

interface Props {
  api: Pick<Api, "signIn">;
  onSignedIn: (token: string) => void;
  notice?: MessageKey;
}

export function LoginScreen({ api, onSignedIn, notice }: Props) {
  const { t } = useLang();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit() {
    if (sending || email.trim() === "" || password === "") return;
    setSending(true);
    setError(null);
    try {
      onSignedIn(await api.signIn(email.trim(), password));
    } catch (e) {
      setError(e instanceof ApiError ? errorKey(e.code) : "error.generic");
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={styles.title}>
          {t("login.title")}
        </Text>
        {notice !== undefined && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.notice}>
            {t(notice)}
          </Text>
        )}
        <View style={styles.field}>
          <Text style={styles.label} nativeID="email-label">
            {t("login.email")}
          </Text>
          <TextInput
            accessibilityLabel={t("login.email")}
            accessibilityLabelledBy="email-label"
            autoCapitalize="none"
            autoComplete="email"
            inputMode="email"
            onChangeText={setEmail}
            style={styles.input}
            value={email}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label} nativeID="password-label">
            {t("login.password")}
          </Text>
          <TextInput
            accessibilityLabel={t("login.password")}
            accessibilityLabelledBy="password-label"
            autoComplete="current-password"
            onChangeText={setPassword}
            onSubmitEditing={() => void submit()}
            secureTextEntry
            style={styles.input}
            value={password}
          />
        </View>
        {error !== null && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
            {t(error)}
          </Text>
        )}
        <Button
          label={t(sending ? "login.sending" : "login.submit")}
          disabled={sending}
          onPress={() => void submit()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  page: { flexGrow: 1, justifyContent: "center", gap: space[4], padding: space[5] },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  notice: { fontFamily: fonts.text, fontSize: 17, color: colors.ink },
  field: { gap: space[1] },
  label: { fontFamily: fonts.textBold, fontSize: 15, color: colors.inkSoft },
  input: {
    minHeight: TOUCH,
    borderWidth: 1,
    borderColor: colors.inkFaint,
    borderRadius: 6,
    paddingHorizontal: space[3],
    fontFamily: fonts.text,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: "#ffffff",
  },
  error: { fontFamily: fonts.text, fontSize: 17, color: colors.danger },
});

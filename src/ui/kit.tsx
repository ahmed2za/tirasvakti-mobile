import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { errorKey, useLang } from "../i18n";
import { colors, fonts, space, TOUCH } from "./theme";

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: "primary" | "plain" | "danger";
  disabled?: boolean;
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  kind = "primary",
  disabled,
  accessibilityLabel,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === "primary" && styles.primary,
        kind === "danger" && styles.danger,
        (pressed || disabled) && styles.dim,
      ]}
    >
      <Text style={[styles.buttonText, kind !== "plain" && styles.buttonTextOnColor]}>{label}</Text>
    </Pressable>
  );
}

/** A pill that is either chosen or not, like the barber row in the book. */
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Loading() {
  const { t } = useLang();
  return (
    <View style={styles.center} accessible accessibilityLabel={t("state.loading")}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

export function ErrorState({ code, onRetry }: { code: string; onRetry: () => void }) {
  const { t } = useLang();
  return (
    <View style={styles.center}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.message}>
        {t(errorKey(code))}
      </Text>
      <Button label={t("state.retry")} onPress={onRetry} />
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.message}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH,
    minWidth: TOUCH,
    paddingHorizontal: space[4],
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: colors.accent },
  danger: { backgroundColor: colors.danger },
  dim: { opacity: 0.7 },
  buttonText: { fontFamily: fonts.textBold, fontSize: 17, color: colors.accent },
  buttonTextOnColor: { color: colors.paper },
  chip: {
    minHeight: TOUCH,
    justifyContent: "center",
    paddingHorizontal: space[4],
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  chipOn: { backgroundColor: colors.accent },
  chipText: { fontFamily: fonts.textBold, fontSize: 17, color: colors.accent },
  chipTextOn: { color: colors.paper },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space[4],
    padding: space[5],
  },
  message: { fontFamily: fonts.text, fontSize: 17, color: colors.inkSoft, textAlign: "center" },
});

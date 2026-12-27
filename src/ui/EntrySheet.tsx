import { useState } from "react";
import { Linking, Modal, ScrollView, StyleSheet, Text, View } from "react-native";

import { ApiError } from "../api/client";
import type { Api } from "../api/client";
import type { AdminBooking, AdminService } from "../api/types";
import { formatTime } from "../domain/time";
import { errorKey, useLang } from "../i18n";
import type { MessageKey } from "../i18n";
import { serviceName } from "./entry";
import { Button } from "./kit";
import { colors, fonts, space } from "./theme";

interface Props {
  entry: AdminBooking;
  services: AdminService[];
  api: Pick<Api, "cancel">;
  /** `changed` is true when the day should be fetched again. */
  onClose: (changed: boolean) => void;
  onExpired: () => void;
  /** Offline copy: nothing can be changed. */
  readOnly?: boolean;
}

export function EntrySheet({ entry, services, api, onClose, onExpired, readOnly }: Props) {
  const { t, lang } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [changed, setChanged] = useState(false);

  const isBreak = entry.kind === "block";
  const service = serviceName(entry, services, lang);
  const phone = entry.customer_phone;

  async function cancel() {
    setSending(true);
    setError(null);
    try {
      await api.cancel(entry.id);
      onClose(true);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "generic";
      if (code === "unauthorized") {
        onExpired();
        return;
      }
      // Gone already (cancelled on the web, say): the book is out of date either way.
      if (code === "not_found") setChanged(true);
      setError(errorKey(code));
      setSending(false);
      setConfirming(false);
    }
  }

  const close = () => {
    // A late answer would close whatever the owner opened next.
    if (!sending) onClose(changed);
  };

  return (
    <Modal animationType="slide" onRequestClose={close} transparent>
      <View style={styles.backdrop}>
        <ScrollView style={styles.sheet} contentContainerStyle={styles.body}>
          <Text accessibilityRole="header" style={styles.title}>
            {isBreak ? t("book.break") : entry.customer_name}
          </Text>
          <Field
            label={t("entry.time")}
          >{`${formatTime(entry.start, lang)} - ${formatTime(entry.end, lang)}`}</Field>
          {phone !== null && <Field label={t("entry.phone")}>{phone}</Field>}
          {service !== null && <Field label={t("entry.service")}>{service}</Field>}
          {entry.note !== null && <Field label={t("entry.note")}>{entry.note}</Field>}
          <Field label={t("entry.source")}>
            {t(entry.source === "web" ? "entry.web" : "entry.owner")}
          </Field>
          {entry.status === "cancelled" && (
            <Text style={styles.badge}>{t("entry.cancelledBadge")}</Text>
          )}
          {error !== null && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
              {t(error)}
            </Text>
          )}
          <View style={styles.actions}>
            {phone !== null && (
              <Button
                label={t("entry.call", { phone })}
                onPress={() => {
                  // An emulator or a tablet may have no dialer.
                  Linking.openURL(`tel:${phone}`).catch(() => {
                    setError("entry.callFailed");
                  });
                }}
              />
            )}
            {entry.status === "active" && !readOnly && !changed && !confirming && (
              <Button
                kind="plain"
                label={t("entry.cancel")}
                onPress={() => {
                  setConfirming(true);
                }}
              />
            )}
            {confirming && (
              <View style={styles.confirm}>
                <Text style={styles.question}>{t("entry.confirm")}</Text>
                <Button
                  kind="danger"
                  label={t("entry.confirmYes")}
                  disabled={sending}
                  onPress={() => void cancel()}
                />
                <Button
                  kind="plain"
                  label={t("entry.keep")}
                  disabled={sending}
                  onPress={() => {
                    setConfirming(false);
                  }}
                />
              </View>
            )}
            <Button kind="plain" label={t("entry.close")} disabled={sending} onPress={close} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(21, 35, 62, 0.4)" },
  sheet: {
    flexGrow: 0,
    maxHeight: "90%",
    backgroundColor: colors.paper,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  body: { gap: space[3], padding: space[5] },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  field: { gap: 2 },
  label: { fontFamily: fonts.textBold, fontSize: 15, color: colors.inkSoft },
  value: { fontFamily: fonts.text, fontSize: 17, color: colors.ink, fontVariant: ["tabular-nums"] },
  badge: { fontFamily: fonts.textBold, fontSize: 17, color: colors.danger },
  error: { fontFamily: fonts.text, fontSize: 17, color: colors.danger },
  actions: { gap: space[2], marginTop: space[2] },
  confirm: {
    gap: space[2],
    padding: space[3],
    borderRadius: 6,
    backgroundColor: colors.dangerWash,
  },
  question: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
});

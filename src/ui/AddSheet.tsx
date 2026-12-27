import { useState } from "react";
import type { ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ApiError } from "../api/client";
import type { Api, NewEntry } from "../api/client";
import type { AdminBarber, AdminService } from "../api/types";
import { clock, istanbulIso } from "../domain/time";
import { errorKey, useLang } from "../i18n";
import type { MessageKey } from "../i18n";
import { Button, Chip } from "./kit";
import { colors, fonts, space, TOUCH } from "./theme";

// The same limits as the web form and the server.
const FIRST = 6 * 60;
const LAST = 23 * 60 + 45;
const STEP = 15;
const LONGEST = 720;

interface Props {
  /** YYYY-MM-DD in Istanbul. */
  day: string;
  /** Active barbers, in the book's order. */
  barbers: AdminBarber[];
  services: AdminService[];
  barberId: number | null;
  /** Minutes after midnight the time starts at. */
  firstMinutes: number;
  api: Pick<Api, "add">;
  /** `saved` is true when the day should be fetched again. */
  onClose: (saved: boolean) => void;
  onExpired: () => void;
}

const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function AddSheet({
  day,
  barbers,
  services,
  barberId,
  firstMinutes,
  api,
  onClose,
  onExpired,
}: Props) {
  const { t, lang } = useLang();
  const [kind, setKind] = useState<"customer" | "block">("customer");
  const [barber, setBarber] = useState(barberId ?? barbers[0]?.id ?? null);
  const [minutes, setMinutes] = useState(within(firstMinutes, FIRST, LAST));
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [length, setLength] = useState(30);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const offered = services.filter((s) => s.is_active).sort((a, b) => a.position - b.position);
  const customer = kind === "customer";

  async function save() {
    if (
      barber === null ||
      (customer && (serviceId === null || name.trim() === "" || phone.trim() === ""))
    ) {
      setError("add.missing");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const base = { barber_id: barber, start: istanbulIso(day, minutes) };
      const entry: NewEntry =
        customer && serviceId !== null
          ? { ...base, kind, service_id: serviceId, name: name.trim(), phone: phone.trim() }
          : {
              ...base,
              kind: "block",
              minutes: length,
              note: note.trim() === "" ? null : note.trim(),
            };
      await api.add(entry);
      onClose(true);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "generic";
      if (code === "unauthorized") {
        onExpired();
        return;
      }
      setError(errorKey(code));
      setSaving(false);
    }
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        // A late answer would close whatever the owner opened next.
        if (!saving) onClose(false);
      }}
      transparent
    >
      <View style={styles.backdrop}>
        <ScrollView
          style={styles.sheet}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          <Text accessibilityRole="header" style={styles.title}>
            {t("add.title")}
          </Text>
          <Group label={t("add.kind")}>
            <Chip
              label={t("add.customer")}
              selected={customer}
              onPress={() => {
                setKind("customer");
              }}
            />
            <Chip
              label={t("add.break")}
              selected={!customer}
              onPress={() => {
                setKind("block");
              }}
            />
          </Group>
          <Group label={t("add.barber")}>
            {barbers.map((b) => (
              <Chip
                key={b.id}
                label={b.name}
                selected={b.id === barber}
                onPress={() => {
                  setBarber(b.id);
                }}
              />
            ))}
          </Group>
          <Stepper
            label={t("add.time")}
            value={clock(minutes)}
            less={t("add.earlier")}
            more={t("add.later")}
            onLess={() => {
              setMinutes((m) => within(m - STEP, FIRST, LAST));
            }}
            onMore={() => {
              setMinutes((m) => within(m + STEP, FIRST, LAST));
            }}
          />
          {customer ? (
            <>
              <Group label={t("add.service")}>
                {offered.map((s) => (
                  <Chip
                    key={s.id}
                    label={lang === "tr" ? s.name_tr : s.name_en}
                    selected={s.id === serviceId}
                    onPress={() => {
                      setServiceId(s.id);
                    }}
                  />
                ))}
              </Group>
              <Input label={t("add.name")} value={name} onChange={setName} autoComplete="name" />
              <Input
                label={t("add.phone")}
                value={phone}
                onChange={setPhone}
                autoComplete="tel"
                phone
              />
            </>
          ) : (
            <>
              <Stepper
                label={t("add.length")}
                value={t("add.minutes", { minutes: String(length) })}
                less={t("add.shorter")}
                more={t("add.longer")}
                onLess={() => {
                  setLength((l) => within(l - STEP, STEP, LONGEST));
                }}
                onMore={() => {
                  setLength((l) => within(l + STEP, STEP, LONGEST));
                }}
              />
              <Input label={t("add.note")} value={note} onChange={setNote} />
            </>
          )}
          {error !== null && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
              {t(error)}
            </Text>
          )}
          <View style={styles.actions}>
            <Button
              label={t(saving ? "add.saving" : "add.save")}
              disabled={saving}
              onPress={() => void save()}
            />
            <Button
              kind="plain"
              label={t("add.cancel")}
              disabled={saving}
              onPress={() => {
                onClose(false);
              }}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row} accessibilityLabel={label}>
        {children}
      </View>
    </View>
  );
}

interface StepperProps {
  label: string;
  value: string;
  less: string;
  more: string;
  onLess: () => void;
  onMore: () => void;
}

function Stepper({ label, value, less, more, onLess, onMore }: StepperProps) {
  // Full names would wrap on a phone and split the value from its buttons.
  const { t } = useLang();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.stepper}>
        <Button kind="plain" label={t("add.minus")} accessibilityLabel={less} onPress={onLess} />
        <Text
          style={styles.value}
          accessibilityLabel={`${label}: ${value}`}
          accessibilityLiveRegion="polite"
        >
          {value}
        </Text>
        <Button kind="plain" label={t("add.plus")} accessibilityLabel={more} onPress={onMore} />
      </View>
    </View>
  );
}

interface InputProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
  autoComplete?: "name" | "tel";
  phone?: boolean;
}

function Input({ label, value, onChange, autoComplete, phone }: InputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoComplete={autoComplete}
        keyboardType={phone ? "phone-pad" : "default"}
        onChangeText={onChange}
        style={styles.input}
        value={value}
      />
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
  body: { gap: space[4], padding: space[5] },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  field: { gap: space[1] },
  label: { fontFamily: fonts.textBold, fontSize: 15, color: colors.inkSoft },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[2] },
  stepper: { flexDirection: "row", alignItems: "center", gap: space[2] },
  value: {
    minWidth: 72,
    textAlign: "center",
    fontFamily: fonts.textBold,
    fontSize: 20,
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  input: {
    minHeight: TOUCH,
    paddingHorizontal: space[3],
    borderWidth: 1,
    borderColor: colors.inkFaint,
    borderRadius: 6,
    backgroundColor: colors.paper,
    fontFamily: fonts.text,
    fontSize: 17,
    color: colors.ink,
  },
  error: { fontFamily: fonts.text, fontSize: 17, color: colors.danger },
  actions: { gap: space[2], marginTop: space[2] },
});

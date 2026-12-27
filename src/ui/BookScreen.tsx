import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  AppState,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ApiError } from "../api/client";
import type { Api } from "../api/client";
import type { AdminBooking, AdminService } from "../api/types";
import { addDays, dayParts, formatTime, istanbulDate, istanbulMinutes } from "../domain/time";
import { useLang } from "../i18n";
import type { Lang, Translate } from "../i18n";
import { activeBarbers, bookReducer, initialBook, visible } from "../state/book";
import { loadSnapshot, saveSnapshot } from "../state/snapshot";
import { AddSheet } from "./AddSheet";
import { serviceName } from "./entry";
import { EntrySheet } from "./EntrySheet";
import { Button, Chip, Empty, ErrorState, Loading } from "./kit";
import { colors, fonts, space, TOUCH } from "./theme";

interface Props {
  api: Pick<Api, "barbers" | "services" | "bookings" | "add" | "cancel">;
  now: () => Date;
  onExpired: () => void;
  onSignOut: () => void;
}

export function BookScreen({ api, now, onExpired, onSignOut }: Props) {
  const { t, lang } = useLang();
  const [state, dispatch] = useReducer(bookReducer, istanbulDate(now()), initialBook);
  const [showCancelled, setShowCancelled] = useState(false);
  const [selected, setSelected] = useState<AdminBooking | null>(null);
  const [adding, setAdding] = useState(false);
  const loading = state.load.status === "loading";

  useEffect(() => {
    if (!loading) return;
    // Answers for a day the owner has already left are dropped.
    let current = true;
    Promise.all([api.barbers(), api.services(), api.bookings(state.day)]).then(
      ([barbers, services, bookings]) => {
        if (!current) return;
        dispatch({ type: "loaded", barbers, services, bookings });
        const instant = now();
        if (state.day === istanbulDate(instant)) {
          const snapshot = { day: state.day, savedAt: instant.toISOString() };
          void saveSnapshot({ ...snapshot, barbers, services, bookings }).catch(() => undefined);
        }
      },
      (error: unknown) => {
        if (!current) return;
        const code = error instanceof ApiError ? error.code : "generic";
        if (code === "unauthorized") onExpired();
        else if (code === "network")
          void loadSnapshot().then((snapshot) => {
            if (!current) return;
            if (snapshot === null) dispatch({ type: "failed", code });
            else dispatch({ type: "offline", snapshot });
          });
        else dispatch({ type: "failed", code });
      },
    );
    return () => {
      current = false;
    };
  }, [api, now, state.day, loading, onExpired]);

  // The shop's date the app last saw, to notice a night spent in the background.
  const seen = useRef(state.day);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (status !== "active") return;
      const today = istanbulDate(now());
      if (today === seen.current) return;
      dispatch({ type: "newDay", was: seen.current, day: today });
      seen.current = today;
    });
    return () => {
      subscription.remove();
    };
  }, [now]);

  const reload = useCallback(() => {
    dispatch({ type: "reload" });
  }, []);
  const goTo = (day: string) => {
    dispatch({ type: "day", day });
  };

  const parts = dayParts(state.day, lang);
  const barbers = activeBarbers(state);
  const { active, cancelled } = visible(state);
  const services = state.load.status === "ready" ? state.load.services : [];
  const savedAt = state.load.status === "ready" ? state.load.savedAt : undefined;
  const instant = now();
  // Today starts at the next quarter hour; any other day at nine.
  const firstMinutes =
    state.day === istanbulDate(instant)
      ? Math.ceil(istanbulMinutes(instant.toISOString()) / 15) * 15
      : 9 * 60;

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.title}>
          {t("book.day", parts)}
        </Text>
        <Button kind="plain" label={t("book.logout")} onPress={onSignOut} />
      </View>
      <View style={styles.dayNav}>
        <Button
          kind="plain"
          label={t("book.prev")}
          onPress={() => {
            goTo(addDays(state.day, -1));
          }}
        />
        <Button
          kind="plain"
          label={t("book.today")}
          onPress={() => {
            goTo(istanbulDate(now()));
          }}
        />
        <Button
          kind="plain"
          label={t("book.next")}
          onPress={() => {
            goTo(addDays(state.day, 1));
          }}
        />
      </View>
      {savedAt !== undefined && (
        <View style={styles.offline}>
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={styles.offlineText}
          >
            {t("book.offline", { time: formatTime(savedAt, lang) })}
          </Text>
          <Button kind="plain" label={t("state.retry")} onPress={reload} />
        </View>
      )}
      {state.load.status === "ready" && savedAt === undefined && barbers.length > 0 && (
        <View style={styles.add}>
          <Button
            label={t("book.add")}
            onPress={() => {
              setAdding(true);
            }}
          />
        </View>
      )}
      {barbers.length > 0 && (
        <ScrollView
          horizontal
          style={styles.chips}
          contentContainerStyle={styles.chipsRow}
          accessibilityLabel={t("book.barbers")}
        >
          {barbers.map((b) => (
            <Chip
              key={b.id}
              label={b.name}
              selected={b.id === state.barberId}
              onPress={() => {
                dispatch({ type: "barber", id: b.id });
              }}
            />
          ))}
        </ScrollView>
      )}
      {state.load.status === "loading" && <Loading />}
      {state.load.status === "error" && <ErrorState code={state.load.code} onRetry={reload} />}
      {state.load.status === "ready" && (
        <FlatList
          data={active}
          keyExtractor={(b) => b.id}
          refreshControl={
            <RefreshControl refreshing={false} onRefresh={reload} colors={[colors.accent]} />
          }
          renderItem={({ item }) => (
            <Row entry={item} services={services} lang={lang} t={t} onOpen={setSelected} />
          )}
          ListEmptyComponent={
            <Empty text={t(barbers.length === 0 ? "book.noBarbers" : "book.empty")} />
          }
          contentContainerStyle={styles.list}
          ListFooterComponent={
            cancelled.length > 0 ? (
              <View style={styles.cancelled}>
                <Button
                  kind="plain"
                  label={t("book.cancelled", { count: String(cancelled.length) })}
                  onPress={() => {
                    setShowCancelled((open) => !open);
                  }}
                />
                {showCancelled &&
                  cancelled.map((b) => (
                    <Row
                      key={b.id}
                      entry={b}
                      services={services}
                      lang={lang}
                      t={t}
                      onOpen={setSelected}
                    />
                  ))}
              </View>
            ) : undefined
          }
        />
      )}
      {adding && (
        <AddSheet
          day={state.day}
          barbers={barbers}
          services={services}
          barberId={state.barberId}
          firstMinutes={firstMinutes}
          api={api}
          onExpired={onExpired}
          onClose={(saved) => {
            setAdding(false);
            if (saved) reload();
          }}
        />
      )}
      {selected !== null && (
        <EntrySheet
          entry={selected}
          services={services}
          api={api}
          readOnly={savedAt !== undefined}
          onExpired={onExpired}
          onClose={(changed) => {
            setSelected(null);
            if (changed) reload();
          }}
        />
      )}
    </View>
  );
}

interface RowProps {
  entry: AdminBooking;
  services: AdminService[];
  lang: Lang;
  t: Translate;
  onOpen: (entry: AdminBooking) => void;
}

function Row({ entry, services, lang, t, onOpen }: RowProps) {
  const start = formatTime(entry.start, lang);
  const end = formatTime(entry.end, lang);
  const isBreak = entry.kind === "block";
  const title = isBreak ? t("book.break") : (entry.customer_name ?? "");
  const service = isBreak ? null : serviceName(entry, services, lang);
  const gone = entry.status === "cancelled";
  const label = [
    t("book.span", { start, end }),
    title,
    service,
    gone ? t("entry.cancelledBadge") : null,
  ]
    .filter((part) => part !== null)
    .join(", ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        onOpen(entry);
      }}
      style={styles.row}
    >
      <View style={styles.margin}>
        {/* The card repeats the time at full size, so the margin copy may scale less. */}
        <Text style={styles.hour} numberOfLines={1} maxFontSizeMultiplier={1.4}>
          {start}
        </Text>
      </View>
      <View style={[styles.entry, isBreak && styles.break, gone && styles.gone]}>
        <Text style={styles.span}>{`${start} - ${end}`}</Text>
        <Text style={styles.name}>{title}</Text>
        {service !== null && <Text style={styles.service}>{service}</Text>}
        {gone && <Text style={styles.badge}>{t("entry.cancelledBadge")}</Text>}
      </View>
    </Pressable>
  );
}

const tabular = { fontVariant: ["tabular-nums" as const] };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[2],
    paddingHorizontal: space[4],
    paddingTop: space[6],
  },
  title: { flexShrink: 1, fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  dayNav: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: space[2] },
  offline: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: space[4],
    marginBottom: space[2],
    paddingLeft: space[3],
    borderRadius: 6,
    backgroundColor: colors.paperDeep,
  },
  offlineText: { flexShrink: 1, fontFamily: fonts.textBold, fontSize: 15, color: colors.ink },
  add: { alignItems: "flex-start", paddingHorizontal: space[4], paddingBottom: space[2] },
  chips: { flexGrow: 0, borderBottomWidth: 1, borderColor: colors.line },
  chipsRow: { gap: space[2], padding: space[3] },
  list: { flexGrow: 1, paddingBottom: space[6] },
  row: { flexDirection: "row", minHeight: TOUCH },
  // The red rule of a paper notebook; the start hour sits in it.
  margin: {
    width: 64,
    alignItems: "flex-end",
    paddingRight: space[2],
    paddingTop: space[3],
    borderRightWidth: 2,
    borderColor: colors.margin,
  },
  hour: { fontFamily: fonts.textBold, fontSize: 15, color: colors.inkSoft, ...tabular },
  entry: {
    flex: 1,
    margin: space[2],
    padding: space[3],
    borderRadius: 6,
    backgroundColor: colors.accentWash,
  },
  break: {
    backgroundColor: colors.paperDeep,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.inkFaint,
  },
  gone: { backgroundColor: colors.paperDeep },
  span: { fontFamily: fonts.text, fontSize: 15, color: colors.inkSoft, ...tabular },
  name: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
  service: { fontFamily: fonts.text, fontSize: 15, color: colors.inkSoft },
  badge: { fontFamily: fonts.textBold, fontSize: 15, color: colors.danger },
  cancelled: { padding: space[2] },
});

import { Fraunces_600SemiBold, useFonts } from "@expo-google-fonts/fraunces";
import { SourceSans3_400Regular, SourceSans3_600SemiBold } from "@expo-google-fonts/source-sans-3";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";

import { LangProvider, langOf } from "../i18n";
import { colors, fonts } from "./theme";

export default function App() {
  const [fontsReady] = useFonts({
    Fraunces_600SemiBold,
    SourceSans3_400Regular,
    SourceSans3_600SemiBold,
  });
  const lang = langOf(Intl.DateTimeFormat().resolvedOptions().locale);

  return (
    <LangProvider lang={lang}>
      <View style={styles.screen}>
        {fontsReady && (
          <Text accessibilityRole="header" style={styles.title}>
            tirasvakti
          </Text>
        )}
        <StatusBar style="dark" />
      </View>
    </LangProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
});

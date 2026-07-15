// Small language toggle pill — top-right position on splash/timeline
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useLang } from "@/src/i18n";
import { colors } from "@/src/theme";

export default function LanguageToggle() {
  const { lang, setLang } = useLang();

  return (
    <View style={styles.wrap} testID="language-toggle">
      <Pressable
        testID="lang-tr"
        onPress={() => setLang("tr")}
        style={[styles.pill, lang === "tr" && styles.pillActive]}
        hitSlop={8}
      >
        <Text style={[styles.text, lang === "tr" && styles.textActive]}>TR</Text>
      </Pressable>
      <Text style={styles.divider}>·</Text>
      <Pressable
        testID="lang-ru"
        onPress={() => setLang("ru")}
        style={[styles.pill, lang === "ru" && styles.pillActive]}
        hitSlop={8}
      >
        <Text style={[styles.text, lang === "ru" && styles.textActive]}>RU</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(10,10,10,0.7)",
  },
  pill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  pillActive: {},
  text: {
    color: colors.textMuted,
    fontSize: 11,
    letterSpacing: 1.5,
    fontWeight: "500",
  },
  textActive: {
    color: colors.gold,
  },
  divider: {
    color: colors.border,
    fontSize: 11,
  },
});

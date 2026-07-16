// Push permission prompt — subtle banner on timeline
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, Platform } from "react-native";
import { colors, fonts } from "@/src/theme";
import { isPushSupported, currentPermission, subscribeToPush } from "@/src/utils/push";
import { storage } from "@/src/utils/storage";

const DISMISSED_KEY = "push_prompt_dismissed";

export default function PushPrompt() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (!isPushSupported()) return;

    (async () => {
      const perm = currentPermission();
      if (perm === "granted" || perm === "denied") return;
      const dismissed = await storage.getItem(DISMISSED_KEY, "");
      if (dismissed) return;
      // Show after a short delay so it doesn't slap the user immediately
      setTimeout(() => setVisible(true), 1400);
    })();
  }, []);

  if (!visible) return null;

  const enable = async () => {
    setBusy(true);
    const result = await subscribeToPush();
    setBusy(false);
    setVisible(false);
    if (result !== "granted") {
      await storage.setItem(DISMISSED_KEY, "1");
    }
  };

  const dismiss = async () => {
    await storage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
  };

  return (
    <View style={styles.wrap} testID="push-prompt">
      <View style={styles.card}>
        <Text style={styles.title}>🔔 Уведомления</Text>
        <Text style={styles.body}>
          Когда откроется новая капсула, я хочу сообщить тебе. Разрешишь?
        </Text>
        <View style={styles.row}>
          <Pressable testID="push-dismiss" onPress={dismiss} style={styles.btnGhost} disabled={busy}>
            <Text style={styles.btnGhostText}>Не сейчас</Text>
          </Pressable>
          <Pressable testID="push-enable" onPress={enable} style={styles.btn} disabled={busy}>
            <Text style={styles.btnText}>{busy ? "..." : "Разрешить"}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderGold,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  title: { color: colors.gold, fontSize: 12, letterSpacing: 2, textTransform: "uppercase" },
  body: { color: colors.text, fontFamily: fonts.serif, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: "row", gap: 10, marginTop: 4 },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 999,
    alignItems: "center",
  },
  btnText: { color: colors.gold, letterSpacing: 2, textTransform: "uppercase", fontSize: 11 },
  btnGhost: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    alignItems: "center",
  },
  btnGhostText: { color: colors.textDim, letterSpacing: 2, textTransform: "uppercase", fontSize: 11 },
});

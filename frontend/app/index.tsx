// Splash / Welcome — cinematic intro for Darya
import { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Pressable, Animated, Easing } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "@/src/theme";

export default function Index() {
  const router = useRouter();
  const logoAnim = useRef(new Animated.Value(0)).current;
  const line1 = useRef(new Animated.Value(0)).current;
  const line2 = useRef(new Animated.Value(0)).current;
  const line3 = useRef(new Animated.Value(0)).current;
  const btnAnim = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(logoAnim, { toValue: 1, duration: 1400, useNativeDriver: true }),
      Animated.timing(line1, { toValue: 1, duration: 1400, useNativeDriver: true }),
      Animated.timing(line2, { toValue: 1, duration: 1400, useNativeDriver: true }),
      Animated.timing(line3, { toValue: 1, duration: 1400, useNativeDriver: true }),
      Animated.timing(btnAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1.05, duration: 2200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 1.0, duration: 2200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    ).start();
  }, [logoAnim, line1, line2, line3, btnAnim, breathe]);

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <View style={styles.center}>
        <Animated.View style={{ opacity: logoAnim, transform: [{ scale: breathe }] }}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoD} testID="brand-logo">D</Text>
          </View>
        </Animated.View>

        <View style={styles.textWrap}>
          <Animated.Text style={[styles.line, { opacity: line1 }]} testID="greeting-line-1">
            Merhaba Darya.
          </Animated.Text>
          <Animated.Text style={[styles.line, { opacity: line2 }]} testID="greeting-line-2">
            Bu uygulamayı sana doğum günün için hazırladım.
          </Animated.Text>
          <Animated.Text style={[styles.lineDim, { opacity: line3 }]} testID="greeting-line-3">
            Ama aslında bu bir hediyeden çok,{"\n"}geleceğe bıraktığım küçük parçalar.
          </Animated.Text>
        </View>

        <Animated.View style={{ opacity: btnAnim, transform: [{ scale: breathe }] }}>
          <Pressable
            testID="open-capsule-button"
            onPress={() => router.push("/timeline")}
            style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
          >
            <Text style={styles.btnText}>Zaman Kapsülünü Aç</Text>
          </Pressable>
        </Animated.View>
      </View>

      <Pressable
        testID="admin-secret-gate"
        onPress={() => router.push("/admin")}
        style={styles.adminGate}
        hitSlop={20}
      >
        <Text style={styles.adminGateText}>·</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 32 },
  logoCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    borderColor: colors.borderGold,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0a0a0a",
    shadowColor: colors.gold,
    shadowOpacity: 0.4,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  logoD: { fontFamily: fonts.serif, fontSize: 64, color: colors.gold, lineHeight: 72, marginTop: 6 },
  textWrap: { alignItems: "center", gap: 14, maxWidth: 380 },
  line: {
    color: colors.text,
    fontFamily: fonts.serif,
    fontSize: 22,
    lineHeight: 32,
    textAlign: "center",
    letterSpacing: 0.3,
  },
  lineDim: {
    color: colors.textDim,
    fontFamily: fonts.serif,
    fontSize: 17,
    fontStyle: "italic",
    lineHeight: 26,
    textAlign: "center",
    marginTop: 4,
  },
  btn: {
    paddingVertical: 18,
    paddingHorizontal: 36,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 999,
    backgroundColor: "transparent",
  },
  btnPressed: { backgroundColor: colors.goldGlow, transform: [{ scale: 0.97 }] },
  btnText: {
    color: colors.gold,
    fontSize: 14,
    letterSpacing: 4,
    textTransform: "uppercase",
    fontWeight: "300",
  },
  adminGate: { position: "absolute", bottom: 8, right: 8, padding: 12 },
  adminGateText: { color: "#1a1a1a", fontSize: 20 },
});

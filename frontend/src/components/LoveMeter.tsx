// Love Meter mini-game — hold the button, watch the meter rise to 100%
import { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, Animated } from "react-native";
import { colors, fonts } from "@/src/theme";

export default function LoveMeter() {
  const [pct, setPct] = useState(0);
  const [done, setDone] = useState(false);
  const heldRef = useRef(false);
  const widthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const id = setInterval(() => {
      if (heldRef.current) {
        setPct((p) => {
          const next = Math.min(100, p + 2);
          Animated.timing(widthAnim, { toValue: next, duration: 80, useNativeDriver: false }).start();
          if (next >= 100) setDone(true);
          return next;
        });
      }
    }, 60);
    return () => clearInterval(id);
  }, [widthAnim]);

  return (
    <View style={styles.box} testID="love-meter">
      <Text style={styles.label}>Mini Game — Love Meter</Text>
      <Text style={styles.instr}>
        {done ? "100%. That's exactly how much I love you." : "Press and hold the button below. The longer you hold, the more it rises."}
      </Text>

      <View style={styles.barBg}>
        <Animated.View
          style={[
            styles.barFill,
            {
              width: widthAnim.interpolate({
                inputRange: [0, 100],
                outputRange: ["0%", "100%"],
              }),
            },
          ]}
        />
      </View>
      <Text style={styles.pct} testID="love-meter-pct">{pct}%</Text>

      <Pressable
        testID="love-meter-button"
        onPressIn={() => (heldRef.current = true)}
        onPressOut={() => (heldRef.current = false)}
        style={({ pressed }) => [styles.btn, pressed && styles.btnDown]}
      >
        <Text style={styles.btnText}>{done ? "Done ❤" : "Hold"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 36,
    padding: 22,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 14,
  },
  label: { color: colors.gold, fontSize: 11, letterSpacing: 3, textTransform: "uppercase" },
  instr: { color: colors.textDim, fontFamily: fonts.serif, fontSize: 15, lineHeight: 22 },
  barBg: { height: 8, backgroundColor: "#1a1a1a", borderRadius: 4, overflow: "hidden", marginTop: 6 },
  barFill: { height: "100%", backgroundColor: colors.gold },
  pct: { color: colors.text, fontFamily: fonts.serif, fontSize: 28, textAlign: "center" },
  btn: {
    padding: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.gold,
    alignItems: "center",
    marginTop: 6,
  },
  btnDown: { backgroundColor: colors.goldGlow },
  btnText: { color: colors.gold, letterSpacing: 2, textTransform: "uppercase", fontSize: 12 },
});

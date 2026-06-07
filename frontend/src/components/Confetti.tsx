// Birthday Confetti — lightweight, pure Animated API (works on web + native)
import { useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, Animated, Dimensions, Easing, Platform } from "react-native";

const COLORS = ["#D4AF37", "#FFFFFF", "#E11D48", "#F59E0B", "#A855F7", "#10B981"];
const PIECES = 80;

type Piece = {
  startX: number;
  driftX: number;
  delay: number;
  duration: number;
  rotateDeg: number;
  size: number;
  color: string;
  shape: "rect" | "square";
};

export default function Confetti({ active }: { active: boolean }) {
  const { width, height } = Dimensions.get("window");
  const W = Math.max(width, 320);
  const H = Math.max(height, 600);

  const pieces = useMemo<Piece[]>(() => {
    return Array.from({ length: PIECES }, () => ({
      startX: Math.random() * W,
      driftX: (Math.random() - 0.5) * 220,
      delay: Math.random() * 800,
      duration: 2800 + Math.random() * 2400,
      rotateDeg: 360 + Math.random() * 720,
      size: 6 + Math.random() * 8,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      shape: Math.random() > 0.5 ? "rect" : "square",
    }));
  }, [W]);

  if (!active) return null;

  return (
    <View style={styles.layer} pointerEvents="none" testID="confetti">
      {pieces.map((p, i) => (
        <Falling key={i} piece={p} H={H} />
      ))}
    </View>
  );
}

function Falling({ piece, H }: { piece: Piece; H: number }) {
  const fall = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fall, {
      toValue: 1,
      delay: piece.delay,
      duration: piece.duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [fall, piece.delay, piece.duration]);

  const translateY = fall.interpolate({ inputRange: [0, 1], outputRange: [-40, H + 40] });
  const translateX = fall.interpolate({ inputRange: [0, 1], outputRange: [0, piece.driftX] });
  const rotate = fall.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${piece.rotateDeg}deg`] });
  const opacity = fall.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 1, 1, 0] });

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: piece.startX,
          width: piece.shape === "rect" ? piece.size * 0.6 : piece.size,
          height: piece.size,
          backgroundColor: piece.color,
          transform: [{ translateY }, { translateX }, { rotate }],
          opacity,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
    zIndex: 50,
  },
  piece: {
    position: "absolute",
    top: 0,
    borderRadius: 2,
  },
});

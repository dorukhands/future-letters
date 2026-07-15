// Capsule detail screen — letter, video, optional mini-game
import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "@/src/theme";
import { getCapsule, type CapsuleFull } from "@/src/api";
import LoveMeter from "@/src/components/LoveMeter";
import MemoryQuiz from "@/src/components/MemoryQuiz";
import VideoPlayer from "@/src/components/VideoPlayer";
import Confetti from "@/src/components/Confetti";
import { playCelebration, resetCelebration } from "@/src/utils/celebration-sound";
import { useLang } from "@/src/i18n";

function useDateFmtDetail() {
  const { t } = useLang();
  return (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    return t.dateFmt(d.getUTCDate(), t.months[d.getUTCMonth()], d.getUTCFullYear());
  };
}

function isBirthdayCapsule(c: CapsuleFull | null): boolean {
  if (!c || c.type !== "date" || !c.unlock_date) return false;
  try {
    const d = new Date(c.unlock_date);
    // Birthday is July 24 (any year)
    return d.getUTCMonth() === 6 && d.getUTCDate() === 24;
  } catch {
    return false;
  }
}

export default function CapsuleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useLang();
  const fmtDate = useDateFmtDetail();
  const [capsule, setCapsule] = useState<CapsuleFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      resetCelebration(); // allow sound to play again on next entry
      (async () => {
        if (!id) return;
        try {
          setLoading(true);
          setError(null);
          const c = await getCapsule(String(id));
          if (mounted) {
            setCapsule(c);
            if (isBirthdayCapsule(c)) {
              playCelebration();
            }
          }
        } catch (e: any) {
          if (mounted) setError(e?.message || t.notTimeYetMsg);
        } finally {
          if (mounted) setLoading(false);
        }
      })();
      return () => {
        mounted = false;
      };
    }, [id]),
  );

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <Confetti active={!loading && !!capsule && isBirthdayCapsule(capsule)} />
      <View style={styles.topBar}>
        <Pressable
          testID="back-button"
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={12}
        >
          <Text style={styles.backText}>← {t.back}</Text>
        </Pressable>
        <Text style={styles.brandTiny}>D</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.gold} />
          </View>
        )}

        {error && (
          <View style={styles.errorBox} testID="capsule-error">
            <Text style={styles.lockIcon}>🔒</Text>
            <Text style={styles.errorTitle}>{t.notTimeYet}</Text>
            <Text style={styles.errorBody}>{error}</Text>
          </View>
        )}

        {capsule && !loading && (
          <View testID="capsule-content">
            {capsule.type === "date" && (
              <Text style={styles.dateLine}>{fmtDate(capsule.unlock_date)}</Text>
            )}
            {capsule.type === "hidden" && capsule.trigger_label && (
              <Text style={styles.dateLine}>{capsule.trigger_label}</Text>
            )}

            <Text style={styles.title} testID="capsule-title">{capsule.title}</Text>

            <View style={styles.divider} />

            <Text style={styles.body} testID="capsule-body">{capsule.body}</Text>

            {capsule.video_base64 ? (
              <View style={styles.videoWrap}>
                <VideoPlayer source={capsule.video_base64} />
              </View>
            ) : null}

            {capsule.mini_game_type === "love-meter" && <LoveMeter />}
            {capsule.mini_game_type === "memory-quiz" && <MemoryQuiz />}

            <View style={styles.signOff}>
              <Text style={styles.signText}>{t.signOff}</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  backBtn: { paddingVertical: 8, paddingRight: 12 },
  backText: { color: colors.textDim, fontSize: 15 },
  brandTiny: { color: colors.gold, fontFamily: fonts.serif, fontSize: 22 },

  scroll: { padding: 28, paddingTop: 16, paddingBottom: 80 },
  loadingBox: { paddingVertical: 80, alignItems: "center" },

  errorBox: {
    marginTop: 80,
    padding: 32,
    alignItems: "center",
    gap: 12,
  },
  lockIcon: { fontSize: 48 },
  errorTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 22 },
  errorBody: { color: colors.textDim, fontFamily: fonts.serif, fontStyle: "italic", textAlign: "center" },

  dateLine: {
    color: colors.gold,
    fontSize: 12,
    letterSpacing: 4,
    textTransform: "uppercase",
    marginBottom: 16,
    fontWeight: "500",
  },
  title: {
    color: colors.text,
    fontFamily: fonts.serif,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: 0.2,
  },
  divider: {
    width: 56,
    height: 1,
    backgroundColor: colors.borderGold,
    marginVertical: 28,
  },
  body: {
    color: colors.text,
    fontFamily: fonts.serif,
    fontSize: 18,
    lineHeight: 30,
    letterSpacing: 0.2,
  },
  videoWrap: {
    marginTop: 32,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: colors.border,
  },
  video: { width: "100%", aspectRatio: 16 / 9 },
  signOff: { marginTop: 56, alignItems: "flex-end" },
  signText: { color: colors.textDim, fontFamily: fonts.serif, fontStyle: "italic", fontSize: 15 },
});

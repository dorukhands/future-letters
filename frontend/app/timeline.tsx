// Timeline screen — vertical date capsules + hidden mood letters
import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "@/src/theme";
import { listCapsules, type Capsule } from "@/src/api";
import { useLang } from "@/src/i18n";
import LanguageToggle from "@/src/components/LanguageToggle";

function useDateFmt() {
  const { t } = useLang();
  const fmtDate = (iso?: string | null) => {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      return t.dateFmt(d.getUTCDate(), t.months[d.getUTCMonth()], d.getUTCFullYear());
    } catch {
      return iso;
    }
  };
  const countdown = (iso?: string | null) => {
    if (!iso) return "";
    const target = new Date(iso).getTime();
    const now = Date.now();
    const ms = target - now;
    if (ms <= 0) return t.unlocked;
    const days = Math.floor(ms / 86400000);
    const hours = Math.floor((ms % 86400000) / 3600000);
    if (days >= 1) return `${days}${t.dayShort} ${hours}${t.hourShort}`;
    const mins = Math.floor((ms % 3600000) / 60000);
    return `${hours}${t.hourShort} ${mins}${t.minuteShort}`;
  };
  return { fmtDate, countdown };
}

export default function Timeline() {
  const router = useRouter();
  const { t } = useLang();
  const { fmtDate, countdown } = useDateFmt();
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const shake = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await listCapsules();
      setCapsules(data);
    } catch (e: any) {
      setError(e?.message || t.loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (!shakeId) return;
    Animated.sequence([
      Animated.timing(shake, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -6, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start(() => setShakeId(null));
  }, [shakeId, shake]);

  const date = capsules.filter((c) => c.type === "date");
  const hidden = capsules.filter((c) => c.type === "hidden");

  const onCapsulePress = (c: Capsule) => {
    if (c.is_unlocked) {
      router.push(`/capsule/${c.id}`);
    } else {
      setShakeId(c.id);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.gold}
          />
        }
      >
        <View style={styles.header} testID="timeline-header">
          <View style={styles.headerTop}>
            <View />
            <LanguageToggle />
          </View>
          <Text style={styles.brandSmall}>D</Text>
          <Text style={styles.title}>{t.appTitle}</Text>
          <Text style={styles.subtitle}>{t.appSubtitle}</Text>
        </View>

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.gold} />
          </View>
        )}

        {error && (
          <View style={styles.errorBox} testID="timeline-error">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {!loading && date.length > 0 && (
          <View style={styles.timelineSection}>
            <Text style={styles.sectionLabel}>{t.timeline}</Text>
            <View style={styles.timeline}>
              {date.map((c, idx) => (
                <Animated.View
                  key={c.id}
                  style={[
                    styles.row,
                    shakeId === c.id ? { transform: [{ translateX: shake }] } : null,
                  ]}
                >
                  <View style={styles.spineCol}>
                    <View
                      style={[
                        styles.node,
                        c.is_unlocked ? styles.nodeOn : styles.nodeOff,
                      ]}
                    />
                    {idx < date.length - 1 && (
                      <View
                        style={[
                          styles.line,
                          c.is_unlocked ? styles.lineOn : styles.lineOff,
                        ]}
                      />
                    )}
                  </View>
                  <Pressable
                    testID={`capsule-card-${c.id}`}
                    onPress={() => onCapsulePress(c)}
                    style={({ pressed }) => [
                      styles.card,
                      c.is_unlocked ? styles.cardOn : styles.cardOff,
                      pressed && { transform: [{ scale: 0.98 }] },
                    ]}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={[styles.dateLabel, c.is_unlocked && styles.dateLabelOn]}>
                        {fmtDate(c.unlock_date)}
                      </Text>
                      <Text style={styles.statusIcon}>
                        {c.is_unlocked ? "✓" : "🔒"}
                      </Text>
                    </View>
                    <Text
                      style={[styles.cardTitle, !c.is_unlocked && styles.cardTitleLocked]}
                      numberOfLines={2}
                    >
                      {c.is_unlocked ? c.title : t.notYet}
                    </Text>
                    {!c.is_unlocked && (
                      <Text style={styles.countdown} testID={`countdown-${c.id}`}>
                        {countdown(c.unlock_date)}
                      </Text>
                    )}
                    {c.is_unlocked && c.has_video && (
                      <Text style={styles.videoTag}>▶ video</Text>
                    )}
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          </View>
        )}

        {!loading && hidden.length > 0 && (
          <View style={styles.hiddenSection} testID="hidden-section">
            <Text style={styles.sectionLabel}>{t.hiddenLetters}</Text>
            <Text style={styles.sectionHint}>{t.hiddenHint}</Text>
            <View style={styles.hiddenList}>
              {hidden.map((c) => (
                <Pressable
                  key={c.id}
                  testID={`hidden-card-${c.id}`}
                  onPress={() => router.push(`/capsule/${c.id}`)}
                  style={({ pressed }) => [
                    styles.hiddenCard,
                    pressed && { transform: [{ scale: 0.98 }], borderColor: colors.borderGold },
                  ]}
                >
                  <Text style={styles.hiddenLabel}>{c.trigger_label}</Text>
                  <Text style={styles.hiddenChevron}>→</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t.footer}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 24, paddingBottom: 80 },
  header: { alignItems: "center", marginTop: 24, marginBottom: 36, gap: 8 },
  headerTop: { position: "absolute", top: -8, right: 0, zIndex: 5 },
  brandSmall: { color: colors.gold, fontFamily: fonts.serif, fontSize: 36, lineHeight: 40 },
  title: { color: colors.text, fontFamily: fonts.serif, fontSize: 22, letterSpacing: 0.6 },
  subtitle: { color: colors.textDim, fontFamily: fonts.serif, fontStyle: "italic", fontSize: 14 },

  loadingBox: { paddingVertical: 60, alignItems: "center" },
  errorBox: { padding: 16, borderRadius: 12, backgroundColor: "#2A0E15", marginVertical: 16 },
  errorText: { color: "#FCA5A5", textAlign: "center" },

  timelineSection: { marginTop: 8 },
  sectionLabel: {
    color: colors.gold,
    fontSize: 11,
    letterSpacing: 3,
    textTransform: "uppercase",
    marginBottom: 16,
    fontWeight: "500",
  },
  sectionHint: { color: colors.textMuted, fontSize: 13, fontStyle: "italic", marginTop: -8, marginBottom: 14 },
  timeline: { gap: 0 },

  row: { flexDirection: "row", alignItems: "stretch", minHeight: 110 },
  spineCol: { width: 32, alignItems: "center", paddingTop: 24 },
  node: { width: 14, height: 14, borderRadius: 7 },
  nodeOn: {
    backgroundColor: colors.gold,
    shadowColor: colors.gold,
    shadowOpacity: 0.7,
    shadowRadius: 10,
  },
  nodeOff: { backgroundColor: "#222", borderWidth: 1, borderColor: "#333" },
  line: { width: 1, flex: 1, marginTop: 4 },
  lineOn: { backgroundColor: colors.goldDim },
  lineOff: { backgroundColor: "#1f1f1f" },

  card: {
    flex: 1,
    borderRadius: 16,
    padding: 18,
    marginLeft: 12,
    marginBottom: 14,
    borderWidth: 1,
  },
  cardOn: { backgroundColor: colors.surface, borderColor: colors.borderGold },
  cardOff: { backgroundColor: "#0a0a0a", borderColor: "#1a1a1a" },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  dateLabel: { color: colors.textMuted, fontSize: 11, letterSpacing: 2, textTransform: "uppercase" },
  dateLabelOn: { color: colors.gold },
  statusIcon: { fontSize: 14 },
  cardTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 19, lineHeight: 26 },
  cardTitleLocked: { color: colors.textMuted, fontStyle: "italic" },
  countdown: { color: colors.textDim, fontSize: 12, marginTop: 8, letterSpacing: 0.6 },
  videoTag: { color: colors.gold, fontSize: 11, marginTop: 8, letterSpacing: 1.5 },

  hiddenSection: { marginTop: 44 },
  hiddenList: { gap: 12 },
  hiddenCard: {
    backgroundColor: colors.burgundy,
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.15)",
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hiddenLabel: { color: colors.text, fontFamily: fonts.serif, fontSize: 16, flex: 1 },
  hiddenChevron: { color: colors.gold, fontSize: 18, marginLeft: 12 },

  footer: { marginTop: 60, alignItems: "center" },
  footerText: { color: colors.textMuted, fontFamily: fonts.serif, fontStyle: "italic", fontSize: 12, letterSpacing: 1 },
});

// Admin panel — password-gated CRUD for capsules
import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { colors, fonts } from "@/src/theme";
import {
  adminLogin,
  adminLogout,
  adminListCapsules,
  adminCreate,
  adminUpdate,
  adminDelete,
  getAdminToken,
  type CapsuleFull,
} from "@/src/api";

export default function Admin() {
  const router = useRouter();
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<CapsuleFull[]>([]);
  const [editing, setEditing] = useState<CapsuleFull | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const t = await getAdminToken();
      if (t) setAuthed(true);
      setChecking(false);
    })();
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const list = await adminListCapsules();
      setItems(list);
    } catch (e: any) {
      setAuthError(e?.message || "Error");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (authed) load();
  }, [authed, load]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const doLogin = async () => {
    setAuthError(null);
    setBusy(true);
    try {
      await adminLogin(password);
      setAuthed(true);
    } catch (e: any) {
      setAuthError(e?.message || "Wrong password");
    } finally {
      setBusy(false);
    }
  };

  const doLogout = async () => {
    await adminLogout();
    setAuthed(false);
    setPassword("");
  };

  const startNew = (type: "date" | "hidden") => {
    setEditing({
      id: "",
      type,
      title: "",
      body: "",
      order: (items[items.length - 1]?.order || 0) + 1,
      is_unlocked: false,
      has_video: false,
      unlock_date: type === "date" ? "2026-12-01T00:00:00+00:00" : null,
      trigger_label: type === "hidden" ? "Open when you want to" : null,
      mini_game_type: null,
      video_base64: null,
    });
  };

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const payload: Partial<CapsuleFull> = {
        type: editing.type,
        title: editing.title,
        body: editing.body,
        order: editing.order,
        unlock_date: editing.type === "date" ? editing.unlock_date : null,
        trigger_label: editing.type === "hidden" ? editing.trigger_label : null,
        mini_game_type: editing.mini_game_type || null,
        video_base64: editing.video_base64 || null,
      };
      if (editing.id) {
        await adminUpdate(editing.id, payload);
        showToast("Updated");
      } else {
        await adminCreate(payload);
        showToast("Added");
      }
      setEditing(null);
      load();
    } catch (e: any) {
      showToast(e?.message || "Error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    try {
      await adminDelete(id);
      showToast("Deleted");
      load();
    } catch (e: any) {
      showToast(e?.message || "Error");
    } finally {
      setBusy(false);
    }
  };

  const toggleLock = async (c: CapsuleFull) => {
    setBusy(true);
    try {
      const next = !c.force_unlocked;
      await adminUpdate(c.id, { force_unlocked: next });
      showToast(next ? "Unlocked 🔓" : "Re-locked 🔒");
      load();
    } catch (e: any) {
      showToast(e?.message || "Error");
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <SafeAreaView style={styles.root}>
        <ActivityIndicator color={colors.gold} style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  if (!authed) {
    return (
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <View style={styles.loginWrap}>
            <Text style={styles.brandBig}>D</Text>
            <Text style={styles.loginTitle}>Admin</Text>
            <Text style={styles.loginHint}>Only you.</Text>
            <TextInput
              testID="admin-password-input"
              value={password}
              onChangeText={setPassword}
              placeholder="password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={styles.passInput}
              autoCapitalize="none"
            />
            {authError && <Text style={styles.errorText}>{authError}</Text>}
            <Pressable testID="admin-login-button" onPress={doLogin} style={styles.btn} disabled={busy}>
              <Text style={styles.btnText}>{busy ? "..." : "Enter"}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (editing) {
    return <Editor editing={editing} setEditing={setEditing} save={save} busy={busy} />;
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace("/")} testID="admin-home">
          <Text style={styles.linkText}>Preview ↗</Text>
        </Pressable>
        <Pressable onPress={doLogout} testID="admin-logout">
          <Text style={styles.linkText}>Sign out</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <Text style={styles.h1}>Capsules</Text>
        <Text style={styles.sub}>{items.length} entries</Text>

        <View style={styles.actionsRow}>
          <Pressable testID="add-date-capsule" onPress={() => startNew("date")} style={styles.smallBtn}>
            <Text style={styles.smallBtnText}>+ Dated</Text>
          </Pressable>
          <Pressable testID="add-hidden-capsule" onPress={() => startNew("hidden")} style={styles.smallBtn}>
            <Text style={styles.smallBtnText}>+ Hidden</Text>
          </Pressable>
        </View>

        {busy && <ActivityIndicator color={colors.gold} style={{ marginTop: 16 }} />}

        <View style={{ gap: 12, marginTop: 16 }}>
          {items.map((c) => {
            const dateLocked = c.type === "date" && c.unlock_date
              ? new Date(c.unlock_date).getTime() > Date.now()
              : false;
            const effectivelyLocked = dateLocked && !c.force_unlocked;
            return (
            <View key={c.id} style={styles.adminItem} testID={`admin-item-${c.id}`}>
              <View style={styles.itemTopRow}>
                <Text style={styles.itemKind}>
                  {c.type === "date" ? (c.unlock_date?.slice(0, 10) ?? "?") : "HIDDEN"}
                </Text>
                {c.type === "date" && (
                  <Text style={[styles.itemBadge, effectivelyLocked ? styles.badgeLocked : styles.badgeOpen]}>
                    {effectivelyLocked ? "🔒 LOCKED" : (c.force_unlocked ? "🔓 FORCED" : "🔓 OPEN")}
                  </Text>
                )}
              </View>
              <Text style={styles.itemTitle} numberOfLines={2}>{c.title}</Text>
              <Text style={styles.itemBody} numberOfLines={2}>{c.body}</Text>
              <View style={styles.itemActions}>
                {c.type === "date" && (
                  <Pressable
                    testID={`toggle-lock-${c.id}`}
                    onPress={() => toggleLock(c)}
                    style={[styles.itemBtn, { borderColor: colors.gold }]}
                  >
                    <Text style={[styles.itemBtnText, { color: colors.gold }]}>
                      {c.force_unlocked ? "Re-lock" : "Unlock now"}
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  testID={`edit-${c.id}`}
                  onPress={() => setEditing(c)}
                  style={styles.itemBtn}
                >
                  <Text style={styles.itemBtnText}>Edit</Text>
                </Pressable>
                <Pressable
                  testID={`delete-${c.id}`}
                  onPress={() => remove(c.id)}
                  style={[styles.itemBtn, { borderColor: colors.error }]}
                >
                  <Text style={[styles.itemBtnText, { color: colors.error }]}>Delete</Text>
                </Pressable>
              </View>
            </View>
            );
          })}
        </View>
      </ScrollView>

      {toast && (
        <View style={styles.toast} testID="admin-toast">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function Editor({
  editing,
  setEditing,
  save,
  busy,
}: {
  editing: CapsuleFull;
  setEditing: (c: CapsuleFull | null) => void;
  save: () => void;
  busy: boolean;
}) {
  const setField = <K extends keyof CapsuleFull>(k: K, v: CapsuleFull[K]) =>
    setEditing({ ...editing, [k]: v });

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => setEditing(null)} testID="editor-cancel">
            <Text style={styles.linkText}>← Cancel</Text>
          </Pressable>
          <Pressable onPress={save} disabled={busy} testID="editor-save">
            <Text style={[styles.linkText, { color: colors.gold }]}>{busy ? "..." : "Save"}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 80, gap: 16 }}>
          <Text style={styles.h1}>{editing.id ? "Edit" : "New Capsule"}</Text>
          <Text style={styles.label}>Type: {editing.type === "date" ? "Dated" : "Hidden (mood-triggered)"}</Text>

          {editing.type === "date" && (
            <Field
              testID="field-unlock-date"
              label="Unlock date (ISO, e.g. 2026-12-01T00:00:00+00:00)"
              value={editing.unlock_date || ""}
              onChange={(v) => setField("unlock_date", v)}
            />
          )}
          {editing.type === "hidden" && (
            <Field
              testID="field-trigger"
              label="Trigger (e.g. Open when you miss me)"
              value={editing.trigger_label || ""}
              onChange={(v) => setField("trigger_label", v)}
            />
          )}

          <Field
            testID="field-title"
            label="Title"
            value={editing.title}
            onChange={(v) => setField("title", v)}
          />
          <Field
            testID="field-body"
            label="Letter body"
            value={editing.body}
            onChange={(v) => setField("body", v)}
            multiline
          />
          <Field
            testID="field-order"
            label="Order (number, lower = appears first)"
            value={String(editing.order)}
            onChange={(v) => setField("order", Number(v) || 0)}
          />
          <Field
            testID="field-mini-game"
            label="Mini game (blank, love-meter, or memory-quiz)"
            value={editing.mini_game_type || ""}
            onChange={(v) => setField("mini_game_type", v || null)}
          />
          <Field
            testID="field-video"
            label="Video (base64 data URL, e.g. data:video/mp4;base64,...)"
            value={editing.video_base64 || ""}
            onChange={(v) => setField("video_base64", v || null)}
            multiline
          />

          <Pressable onPress={save} disabled={busy} style={styles.btn} testID="editor-save-big">
            <Text style={styles.btnText}>{busy ? "..." : "Save"}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline,
  testID,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  testID?: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, multiline && { minHeight: 120, textAlignVertical: "top" }]}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  linkText: { color: colors.textDim, fontSize: 15 },
  loginWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  brandBig: { color: colors.gold, fontFamily: fonts.serif, fontSize: 72 },
  loginTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 24 },
  loginHint: { color: colors.textDim, fontStyle: "italic", marginBottom: 16 },
  passInput: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    color: colors.text,
    textAlign: "center",
    fontSize: 22,
    letterSpacing: 8,
    paddingVertical: 14,
    width: "100%",
    maxWidth: 280,
  },
  btn: {
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 999,
    paddingHorizontal: 32,
    paddingVertical: 14,
    marginTop: 12,
  },
  btnText: { color: colors.gold, letterSpacing: 3, textTransform: "uppercase", fontSize: 12 },
  errorText: { color: "#FCA5A5", marginTop: 4 },

  h1: { color: colors.text, fontFamily: fonts.serif, fontSize: 28, marginBottom: 4 },
  sub: { color: colors.textDim, fontSize: 13, marginBottom: 16 },
  actionsRow: { flexDirection: "row", gap: 10 },
  smallBtn: {
    borderWidth: 1,
    borderColor: colors.borderGold,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  smallBtnText: { color: colors.gold, fontSize: 13 },

  adminItem: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  itemTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  itemBadge: {
    fontSize: 10,
    letterSpacing: 1.5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  },
  badgeLocked: { color: colors.textMuted, backgroundColor: "#1a1a1a" },
  badgeOpen: { color: colors.gold, backgroundColor: colors.goldGlow },
  itemKind: { color: colors.gold, fontSize: 11, letterSpacing: 2, textTransform: "uppercase" },
  itemTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 17 },
  itemBody: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  itemActions: { flexDirection: "row", gap: 8, marginTop: 8, flexWrap: "wrap" },
  itemBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  },
  itemBtnText: { color: colors.text, fontSize: 13 },

  label: { color: colors.textDim, fontSize: 12, letterSpacing: 1 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
  },

  toast: {
    position: "absolute",
    bottom: 24,
    left: 24,
    right: 24,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderGold,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  toastText: { color: colors.gold, fontSize: 13, letterSpacing: 1 },
});

import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ReactNode, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AUTH, AuthBackground } from "../auth/auth-ui";
import { useAdmin } from "../../store/admin-store";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useMemo } from "react";
import { useTheme } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

/** Admin colours, built from the current theme (use `const C = useC()` inside a component). */
export const makeC = (t: AppTheme) => ({
  navy: t.isDark ? "#243556" : "#183153",
  ink: t.text,
  orange: AUTH.orange,
  orangeSoft: t.orangeSoft,
  bg: t.bg,
  card: t.card,
  line: t.cardBorder,
  mute: t.muted,
  chip: t.fill,
  red: t.isDark ? "#FF8A80" : t.red,
  redSoft: t.isDark ? "rgba(255,138,128,0.14)" : t.redSoft,
  green: t.green,
  greenSoft: t.greenSoft,
  amber: t.amber,
  amberSoft: t.amberSoft,
  sheet: t.sheet,
  field: t.fill,
  faint: t.w(0.4),
});
export type AdminColors = ReturnType<typeof makeC>;
export const useC = () => {
  const { theme } = useTheme();
  return useMemo(() => makeC(theme), [theme]);
};
export const F = { r: "PlusJakartaSans-Regular", m: "PlusJakartaSans-Medium", s: "PlusJakartaSans-SemiBold", b: "PlusJakartaSans-Bold" };

export const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
export const naira = (n: number) => "₦" + n.toLocaleString("en-NG");
const valid = (iso?: string) => !!iso && !isNaN(+new Date(iso));
export const dateOf = (iso?: string) => valid(iso) ? new Date(iso!).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
export const whenOf = (iso?: string) => {
  if (!valid(iso)) return "—";
  const d = new Date(iso!), t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const days = Math.floor((Date.now() - +d) / 864e5);
  return days === 0 ? `Today, ${t}` : days === 1 ? `Yesterday, ${t}` : dateOf(iso);
};
export const agoOf = (iso?: string) => {
  if (!valid(iso)) return "";
  const m = Math.floor((Date.now() - +new Date(iso!)) / 6e4);
  return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : m < 2880 ? "Yesterday" : dateOf(iso);
};

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => {
  const st = useSt()
  return <View style={[st.card, style]}>{children}</View>
};

export const Avatar = ({
  name,
  size = 40,
  solid,
  image,
}: {
  name: string;
  size?: number;
  solid?: boolean;
  image?: string;
}) => {
  const C = useC();
  const [failed, setFailed] = useState(false);
  const showImage = !!image && !failed;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: solid ? C.orange : "rgba(255,133,0,0.2)",
        borderWidth: solid || showImage ? 0 : 1,
        borderColor: "rgba(255,133,0,0.4)",
      }}
    >
      {showImage ? (
        <Image
          source={{ uri: image }}
          style={{ width: size, height: size }}
          contentFit="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={{ fontFamily: F.b, fontSize: size * 0.34, color: solid ? "#fff" : C.orange }}>
          {initials(name || "")}
        </Text>
      )}
    </View>
  );
};

type Tone = "pending" | "verified" | "available" | "occupied";
export const Pill = ({ tone, label }: { tone: Tone; label?: string }) => {
  const C = useC();
  const tones = { pending: [C.amberSoft, C.amber], verified: [C.greenSoft, C.green], available: [C.greenSoft, C.green], occupied: [C.chip, C.mute] } as const;
  return (
  <View style={{ backgroundColor: tones[tone][0], paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 }}>
    <Text style={{ fontFamily: F.s, fontSize: 10.5, color: tones[tone][1], textTransform: "capitalize" }}>{label ?? tone}</Text>
  </View>
  );
};

export const IconBtn = ({ icon, onPress, danger, size = 36 }: { icon: any; onPress: () => void; danger?: boolean; size?: number }) => {
  const C = useC()
  return (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: danger ? C.redSoft : C.card, borderWidth: danger ? 0 : 1, borderColor: C.line }}>
    <Feather name={icon} size={size * 0.46} color={danger ? C.red : C.ink} />
  </Pressable>
)
};

/** Sits at the top of a screen and stays put while the list below scrolls. */
export const FixedTop = ({ children }: { children: ReactNode }) => {
  const st = useSt()
  return <View style={st.fixedTop}>{children}</View>
};

export const Header = ({ eyebrow, title, back, right }: { eyebrow?: string; title: string; back?: boolean; right?: ReactNode }) => {
  const st = useSt()
  return (
  <View style={st.header}>
    {back && <IconBtn icon="chevron-left" size={40} onPress={() => router.back()} />}
    <View style={{ flex: 1 }}>
      {!!eyebrow && <Text style={st.eyebrow}>{eyebrow}</Text>}
      <Text style={st.title}>{title}</Text>
    </View>
    {right}
  </View>
)
};

/** Bell (with unread count) + sign out, used on every main tab. */
export const TopActions = () => {
  const C = useC()
  const st = useSt()
  const [out, setOut] = useState(false);
  const logout = useAdmin((s) => s.logout);
  const unread = useUnreadNotificationCount().data ?? 0;
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Pressable accessibilityLabel="Notifications" onPress={() => router.push("/admin/notifications")} style={st.round}>
        <Feather name="bell" size={20} color={C.ink} />
        {unread > 0 && (
          <View style={st.badge}><Text style={{ fontFamily: F.b, fontSize: 9, color: "#fff" }}>{unread > 9 ? "9+" : unread}</Text></View>
        )}
      </Pressable>
      <Pressable accessibilityLabel="Sign out" onPress={() => setOut(true)} style={st.round}>
        <Feather name="log-out" size={20} color={C.ink} />
      </Pressable>
      <Confirm visible={out} title="Sign out?" body="You will need to sign in again to manage Ridify." action="Sign out" onCancel={() => setOut(false)} onConfirm={async () => logout()} />
    </View>
  );
};

export const Screen = ({ children }: { children: ReactNode }) => {
  const C = useC()
  const { theme: th } = useTheme()
  return (
  <View style={{ flex: 1, backgroundColor: C.bg }}>
    <StatusBar style={th.statusBar} backgroundColor={th.bgTop} translucent={false} />
    <AuthBackground />
    <SafeAreaView edges={["top"]} style={{ flex: 1 }}>{children}</SafeAreaView>
  </View>
)
};

export const Search = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => {
  const C = useC()
  const st = useSt()
  return (
  <View style={st.search}>
    <Feather name="search" size={17} color={C.mute} />
    <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.faint} selectionColor={C.orange} style={{ flex: 1, fontFamily: F.r, fontSize: 13, color: C.ink }} autoCapitalize="none" />
  </View>
)
};

export const Segments = ({ items, value, onChange }: { items: { key: string; label: string; count: number }[]; value: string; onChange: (k: string) => void }) => {
  const C = useC()
  const st = useSt()
  return (
  <View style={st.seg}>
    {items.map((i) => (
      <Pressable key={i.key} onPress={() => onChange(i.key)} style={[st.segItem, value === i.key && { backgroundColor: C.orange }]}>
        <Text style={{ fontFamily: F.s, fontSize: 12.5, color: value === i.key ? "#fff" : C.mute }}>{i.label}</Text>
        <View style={[st.count, value === i.key && { backgroundColor: "rgba(255,255,255,0.28)" }]}><Text style={{ fontFamily: F.s, fontSize: 10, color: value === i.key ? "#fff" : C.mute }}>{i.count}</Text></View>
      </Pressable>
    ))}
  </View>
)
};

/** Loading / error / empty wrapper for list screens. */
export const State = ({ loading, error, empty, emptyText, retry, children }: { loading: boolean; error: string; empty: boolean; emptyText: string; retry: () => void; children: ReactNode }) => {
  const C = useC()
  if (loading && empty) return <ActivityIndicator color={C.orange} style={{ marginTop: 60 }} />;
  if (error && empty) return <Msg text={error} action="Try again" onPress={retry} />;
  if (empty) return <Msg text={emptyText} />;
  return <>{children}</>;
};
const Msg = ({ text, action, onPress }: { text: string; action?: string; onPress?: () => void }) => {
  const C = useC()
  const st = useSt()
  return (
  <View style={{ alignItems: "center", padding: 40, gap: 14 }}>
    <Text style={{ fontFamily: F.m, fontSize: 13, color: C.mute, textAlign: "center" }}>{text}</Text>
    {action && <Pressable onPress={onPress} style={st.ghost}><Text style={{ fontFamily: F.s, fontSize: 12.5, color: C.ink }}>{action}</Text></Pressable>}
  </View>
)
};

/**
 * Confirmation dialog. onConfirm may be async; errors are shown inside the dialog.
 * Set askReason to make the admin type a reason first; it is passed to onConfirm.
 */
export const Confirm = ({ visible, title, body, action = "Delete", askReason, onCancel, onConfirm }: { visible: boolean; title: string; body: string; action?: string; askReason?: boolean; onCancel: () => void; onConfirm: (reason: string) => Promise<void> }) => {
  const C = useC()
  const st = useSt()
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [reason, setReason] = useState("");
  const close = () => { setReason(""); setErr(""); onCancel(); };
  const run = async () => {
    const text = reason.trim();
    if (askReason && !text) { setErr("Please give a reason."); return; }
    setBusy(true); setErr("");
    try { await onConfirm(text); setReason(""); onCancel(); } catch (e: any) { setErr(e?.message ?? "Something went wrong. Try again."); } finally { setBusy(false); }
  };
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView style={st.scrim} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={st.dialog}>
          <AuthBackground />
          <View style={st.bin}><Feather name={action === "Delete" ? "trash-2" : "log-out"} size={20} color={C.red} /></View>
          <Text style={{ fontFamily: F.b, fontSize: 16, color: C.ink, marginTop: 14 }}>{title}</Text>
          <Text style={{ fontFamily: F.r, fontSize: 12.5, color: C.mute, textAlign: "center", marginTop: 6, lineHeight: 18 }}>{body}</Text>
          {askReason && (
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Reason (required)"
              placeholderTextColor={C.faint}
              selectionColor={C.orange}
              multiline
              style={{ width: "100%", minHeight: 76, marginTop: 14, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.field, paddingHorizontal: 14, paddingVertical: 12, fontFamily: F.r, fontSize: 13, color: C.ink, textAlignVertical: "top" }}
            />
          )}
          {!!err && <Text style={{ fontFamily: F.m, fontSize: 12, color: C.red, marginTop: 8, textAlign: "center" }}>{err}</Text>}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
            <Pressable onPress={close} style={[st.dBtn, { backgroundColor: C.chip }]}><Text style={{ fontFamily: F.s, color: C.ink }}>Cancel</Text></Pressable>
            <Pressable disabled={busy} onPress={run} style={[st.dBtn, { backgroundColor: "#E5484D" }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ fontFamily: F.s, color: "#fff" }}>{action}</Text>}</Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export const DeleteButton = ({ label, onPress }: { label: string; onPress: () => void }) => {
  const C = useC()
  const st = useSt()
  return (
  <Pressable onPress={onPress} style={st.delWide}>
    <Feather name="trash-2" size={15} color={C.red} />
    <Text style={{ fontFamily: F.s, fontSize: 12.5, color: C.red }}>{label}</Text>
  </Pressable>
)
};

const makeSt = (t: AppTheme) => {
  const C = makeC(t); return StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line },
  fixedTop: { paddingTop: 4, borderBottomWidth: 1, borderBottomColor: t.w(0.06) },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  eyebrow: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: C.mute, marginBottom: 2 },
  title: { fontFamily: F.b, fontSize: 22, color: C.ink },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  badge: { position: "absolute", top: 7, right: 7, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, alignItems: "center", justifyContent: "center", backgroundColor: C.orange },
  dot: { position: "absolute", top: 2, right: 2, width: 9, height: 9, borderRadius: 5, backgroundColor: C.orange, borderWidth: 1.5, borderColor: C.bg },
  search: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.field, borderRadius: 16, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, height: 48, marginHorizontal: 20, marginBottom: 14 },
  seg: { flexDirection: "row", backgroundColor: t.w(0.08), borderRadius: 16, padding: 4, marginHorizontal: 20, marginBottom: 14 },
  segItem: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 38, borderRadius: 12 },
  count: { minWidth: 20, paddingHorizontal: 6, height: 18, borderRadius: 9, backgroundColor: t.w(0.14), alignItems: "center", justifyContent: "center" },
  ghost: { paddingHorizontal: 16, height: 38, borderRadius: 12, backgroundColor: C.chip, alignItems: "center", justifyContent: "center" },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", padding: 28 },
  dialog: { width: "100%", maxWidth: 360, backgroundColor: C.sheet, borderRadius: 24, padding: 24, alignItems: "center", overflow: "hidden", borderWidth: 1, borderColor: C.line },
  bin: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.redSoft, alignItems: "center", justifyContent: "center" },
  dBtn: { flex: 1, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  delWide: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", height: 48, borderRadius: 14, backgroundColor: C.redSoft, borderWidth: 1, borderColor: "rgba(255,138,128,0.35)", marginHorizontal: 20 },
}); };
const useSt = () => {
  const { theme } = useTheme();
  return useMemo(() => makeSt(theme), [theme]);
};
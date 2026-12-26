import type { AppTheme } from "@/constants/app-theme";
import { useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Avatar,
  dateOf,
  F,
  FixedTop,
  Header,
  IconBtn,
  makeC,
  Pill,
  Screen,
  Search,
  State,
  TopActions,
  useC,
  whenOf,
} from "../../../components/admin/ui";
import { AuthBackground } from "../../../components/auth/auth-ui";
import BottomSheet from "../../../components/bottom-sheet";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { adminApi, Kyc } from "../../../lib/api/admin";
import { getErrorMessage } from "../../../lib/api/client";
import { useAdminAllKyc } from "../../../lib/api/queries/adminRental";
import { availabilityFromApi, tradeFromApi } from "../../../lib/api/values";
import { useAdmin } from "../../../store/admin-store";

type Tab = "all" | "pending" | "verified";

/** "Landlord (Owner)" -> { role: "Landlord", detail: "Owner" } */
const splitDoc = (docType?: string) => {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(docType ?? "");
  return m
    ? { role: m[1] || "Account", detail: m[2] }
    : { role: docType || "Account", detail: "" };
};

const roleIcon = (role: string) =>
  /landlord/i.test(role)
    ? "home"
    : /artisan/i.test(role)
      ? "tool"
      : /agency|employer|company/i.test(role)
        ? "briefcase"
        : "user";

/** "soleOwner" -> "Sole owner" */
const humanize = (s?: string) => {
  const t = (s ?? "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};

export default function KycScreen() {
  const C = useC();
  // const { theme: th } = useTheme();
  const s = useThemedStyles(makeS);
  const kyc = useAdmin((s) => s.kyc);
  const verified = useAdmin((s) => s.verified);
  const pending = useAdmin((s) => s.pending);
  const loading = useAdmin((s) => s.loading);
  const error = useAdmin((s) => s.error);
  const load = useAdmin((s) => s.load);
  const approveKyc = useAdmin((s) => s.approveKyc);
  const removeKyc = useAdmin((s) => s.removeKyc);

  const rental = useAdminAllKyc();
  const rentalWaiting = (rental.data ?? []).filter(
    (k) => !k.kycVerified,
  ).length;
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Kyc | null>(null);
  const [open, setOpen] = useState(false);
  // pop-up used to confirm deleting a KYC record
  const { show: showDialog, dialog } = useAppDialog();

  const askDelete = (k: Kyc) =>
    showDialog({
      variant: "warning",
      title: "Delete this record?",
      message: `${k.name || "This"}’s KYC will be permanently removed. This action cannot be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      errorTitle: "Could not delete",
      // returns the promise: the button shows a spinner until the server answers
      onPrimary: () => removeKyc(k.id),
      secondaryLabel: "Cancel",
    });

  const clean = (a: Kyc[] | null | undefined) =>
    (Array.isArray(a) ? a : []).filter((k): k is Kyc => !!k && !!k.id);
  const all = clean(kyc),
    pend = clean(pending),
    ver = clean(verified);

  const needle = q.trim().toLowerCase();
  const rows = (
    tab === "pending" ? pend : tab === "verified" ? ver : all
  ).filter((k) =>
    `${k.name ?? ""} ${k.email ?? ""} ${k.companyName ?? ""} ${k.primaryTrade ?? ""} ${k.id}`
      .toLowerCase()
      .includes(needle),
  );

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "all", label: "All", count: all.length },
    { key: "pending", label: "Pending", count: pend.length },
    { key: "verified", label: "Verified", count: ver.length },
  ];

  return (
    <Screen>
      <FixedTop>
        <Header
          eyebrow={`${all.length} total ${all.length === 1 ? "submission" : "submissions"}`}
          title="KYC management"
          right={<TopActions />}
        />
        <Search
          value={q}
          onChange={setQ}
          placeholder="Search name, email, company, trade or KYC ID"
        />
        <View style={s.tabsRow}>
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[s.tab, active && s.tabActive]}
              >
                <Text style={[s.tabText, active && s.tabTextActive]}>
                  {t.label}
                </Text>
                <View style={[s.tabCount, active && s.tabCountActive]}>
                  <Text
                    style={[s.tabCountText, active && { color: "#FFFFFF" }]}
                  >
                    {t.count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </FixedTop>

      <FlatList
        data={rows}
        keyExtractor={(k, i) => k?.id ?? String(i)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 18,
          paddingBottom: 28,
          gap: 14,
        }}
        ListHeaderComponent={
          <Pressable
            onPress={() => router.push("/admin/rental-kyc" as any)}
            style={[
              s.card,
              { flexDirection: "row", alignItems: "center", gap: 12 },
            ]}
          >
            <Feather name="package" size={20} color={C.orange} />
            <View style={{ flex: 1 }}>
              <Text style={s.name}>Rental owner KYC</Text>
              <Text style={s.email}>
                {rental.isLoading
                  ? "Loading…"
                  : rental.isError
                    ? "Couldn’t load. Tap to open."
                    : `${rentalWaiting} pending · ${(rental.data?.length ?? 0) - rentalWaiting} verified`}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={C.mute} />
          </Pressable>
        }
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={load}
            tintColor={C.orange}
          />
        }
        ListEmptyComponent={
          <State
            loading={loading}
            error={error}
            empty
            emptyText={
              q
                ? "No submissions match your search."
                : tab === "pending"
                  ? "No pending reviews. You’re all caught up."
                  : "No KYC submissions yet."
            }
            retry={load}
          >
            {null}
          </State>
        }
        renderItem={({ item: k }) => {
          const { role, detail } = splitDoc(k.docType);
          return (
            <View style={s.card}>
              <View style={s.cardTop}>
                <Avatar name={k.name ?? ""} size={48} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={s.name}>
                    {k.name || "Unnamed"}
                  </Text>
                  <Text numberOfLines={1} style={s.email}>
                    {k.email || "—"}
                  </Text>
                </View>
                <Pill tone={k.verified ? "verified" : "pending"} />
              </View>

              <View style={s.metaRow}>
                <View style={s.chip}>
                  <Feather
                    name={roleIcon(role) as any}
                    size={12}
                    color={C.orange}
                  />
                  <Text numberOfLines={1} style={s.chipText}>
                    {role}
                    {detail ? ` · ${detail}` : ""}
                  </Text>
                </View>
                <View style={s.metaTime}>
                  <Feather name="clock" size={12} color={C.mute} />
                  <Text style={s.metaTimeText}>{whenOf(k.submittedAt)}</Text>
                </View>
              </View>

              <View style={s.actions}>
                <Pressable
                  onPress={() => {
                    setSel(k);
                    setOpen(true);
                  }}
                  style={({ pressed }) => [
                    s.reviewBtn,
                    k.verified ? s.reviewBtnGhost : s.reviewBtnPrimary,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <Feather
                    name={k.verified ? "eye" : "shield"}
                    size={15}
                    color={k.verified ? C.ink : "#FFFFFF"}
                  />
                  <Text style={[s.reviewText, k.verified && s.reviewTextGhost]}>
                    {k.verified ? "View details" : "Review & verify"}
                  </Text>
                </Pressable>
                <IconBtn
                  icon="trash-2"
                  danger
                  size={44}
                  onPress={() => askDelete(k)}
                />
              </View>
            </View>
          );
        }}
      />

      {/* Stays mounted after closing so the sheet can slide down smoothly */}
      {sel && (
        <ReviewSheet
          key={sel.id}
          visible={open}
          kyc={sel}
          onClose={() => setOpen(false)}
          onApprove={async () => {
            await approveKyc(sel.id);
          }}
          onDelete={() => {
            setOpen(false);
            setTimeout(() => askDelete(sel), 300);
          }}
        />
      )}
      {dialog}
    </Screen>
  );
}

type InfoRow = { icon: any; label: string; value?: string; lines?: number };
type Doc = { label: string; url?: string };

/** A grouped list of label + value rows */
function InfoPanel({ rows }: { rows: InfoRow[] }) {
  const C = useC();
  const s = useThemedStyles(makeS);
  return (
    <View style={s.panel}>
      {rows.map((r, i) => (
        <View key={r.label} style={[s.detailRow, i > 0 && s.detailDivider]}>
          <View style={s.detailIcon}>
            <Feather name={r.icon} size={15} color={C.orange} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.detailLabel}>{r.label}</Text>
            <Text selectable numberOfLines={r.lines ?? 1} style={s.detailValue}>
              {r.value || "—"}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Small preview of a document; shows an icon when there is no picture or it cannot load */
function DocThumb({ url }: { url?: string }) {
  const C = useC();
  const [failed, setFailed] = useState(false);
  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: "rgba(255,133,0,0.16)",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {url && !failed ? (
        <Image
          source={{ uri: url }}
          style={{ width: 44, height: 44 }}
          contentFit="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Feather name="file-text" size={18} color={C.orange} />
      )}
    </View>
  );
}

const yearsText = (n?: number) =>
  n == null ? "" : n === 1 ? "1 year" : `${n} years`;

function ReviewSheet({
  visible,
  kyc,
  onClose,
  onApprove,
  onDelete,
}: {
  visible: boolean;
  kyc: Kyc;
  onClose: () => void;
  onApprove: () => Promise<void>;
  onDelete: () => void;
}) {
  const C = useC();
  const s = useThemedStyles(makeS);
  const [k, setK] = useState(kyc),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const [viewing, setViewing] = useState<{ title: string; url: string } | null>(
      null,
    ),
    [imgFailed, setImgFailed] = useState(false);

  // Fetch the full record (documents, company, work or personal details) from the server by id
  useEffect(() => {
    adminApi
      .kycById(kyc.id)
      .then((d) =>
        setK({
          ...kyc,
          ...Object.fromEntries(
            Object.entries(d).filter(([, v]) => v !== "" && v != null),
          ),
        }),
      )
      .catch(() => {});
  }, [kyc]);

  const approve = async () => {
    setBusy(true);
    setErr("");
    try {
      await onApprove();
      onClose();
    } catch (e) {
      setErr(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const { role, detail } = splitDoc(k.docType);
  const isArtisan = /artisan/i.test(role);
  const isLandlord = /landlord/i.test(role);
  const isCompany =
    !isArtisan &&
    !isLandlord &&
    (/agency|employer/i.test(role) || !!k.companyName);

  const contact: InfoRow[] = [
    {
      icon: "mail",
      label: isCompany ? "Work email" : "Email address",
      value: k.email,
    },
    { icon: "phone", label: "Phone number", value: k.phone },
    { icon: "calendar", label: "Submitted", value: whenOf(k.submittedAt) },
    { icon: "hash", label: "KYC reference", value: k.id },
  ];

  const company: InfoRow[] = isCompany
    ? [
        {
          icon: "briefcase",
          label: "Company name",
          value: k.companyName,
          lines: 2,
        },
        { icon: "user", label: "Job title", value: k.jobTitle },
        {
          icon: "file-text",
          label: "Registration number",
          value: k.registrationNumber,
        },
        {
          icon: "map-pin",
          label: "Registered address",
          value: k.registrationAddress,
          lines: 3,
        },
        { icon: "globe", label: "Website", value: k.companyWebsite, lines: 2 },
        {
          icon: "users",
          label: "Organisation size",
          value: k.organizationSize ? `${k.organizationSize} employees` : "",
        },
      ]
    : [];

  const work: InfoRow[] = isArtisan
    ? [
        {
          icon: "tool",
          label: "Primary trade",
          value: tradeFromApi(k.primaryTrade),
        },
        { icon: "map-pin", label: "Location", value: k.location, lines: 2 },
        {
          icon: "award",
          label: "Experience",
          value: yearsText(k.yearsOfExperience),
        },
        {
          icon: "clock",
          label: "Availability",
          value: availabilityFromApi(k.availability),
        },
        {
          icon: "align-left",
          label: "About their work",
          value: k.about,
          lines: 6,
        },
      ]
    : [];

  const landlord: InfoRow[] = isLandlord
    ? [
        {
          icon: "calendar",
          label: "Date of birth",
          value: k.dateOfBirth ? dateOf(k.dateOfBirth) : "",
        },
        { icon: "home", label: "Home address", value: k.homeAddress, lines: 3 },
        { icon: "map-pin", label: "City", value: k.city },
        {
          icon: "map",
          label: "Property address",
          value: k.propertyAddress,
          lines: 3,
        },
        {
          icon: "layers",
          label: "Number of properties",
          value:
            k.numberOfProperties != null ? String(k.numberOfProperties) : "",
        },
        {
          icon: "key",
          label: "Ownership type",
          value: humanize(k.ownershipType),
        },
      ]
    : [];

  const docs: Doc[] = isCompany
    ? [
        { label: "Identity document", url: k.docUrl },
        { label: "Business document", url: k.businessDocument },
        { label: "Selfie", url: k.selfie },
      ]
    : isArtisan || isLandlord
      ? [
          { label: "Identity document", url: k.docUrl },
          { label: "Selfie", url: k.selfie },
        ]
      : [{ label: "Identity document", url: k.docUrl }];

  const openDoc = (d: Doc) => {
    if (!d.url) return;
    setImgFailed(false);
    setViewing({ title: d.label, url: d.url });
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        variant="dark"
        dismissable={!busy}
      >
        <View style={{ gap: 14, flexShrink: 1 }}>
          <View style={s.sheetHead}>
            <IconBtn icon="chevron-left" size={40} onPress={onClose} />
            <View style={{ flex: 1 }}>
              <Text style={s.sheetEyebrow}>KYC details</Text>
              <Text style={s.sheetTitle}>Review submission</Text>
            </View>
            <IconBtn icon="trash-2" danger size={40} onPress={onDelete} />
          </View>

          <ScrollView
            style={{ flexShrink: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 14 }}
          >
            {/* Profile */}
            <View style={s.profile}>
              <Avatar name={k.name ?? ""} size={64} />
              <Text style={s.profileName}>{k.name || "Unnamed"}</Text>
              <Text style={s.profileRole}>
                {role}
                {detail ? ` · ${detail}` : ""}
              </Text>
              <View style={{ marginTop: 8 }}>
                <Pill tone={k.verified ? "verified" : "pending"} />
              </View>
            </View>

            {/* Contact */}
            <InfoPanel rows={contact} />

            {/* Company (agencies and employers only) */}
            {company.length > 0 && (
              <>
                <Text style={s.sectionTitle}>Company details</Text>
                <InfoPanel rows={company} />
              </>
            )}

            {/* Work details (artisans only) */}
            {work.length > 0 && (
              <>
                <Text style={s.sectionTitle}>Work details</Text>
                <InfoPanel rows={work} />
              </>
            )}

            {/* Landlord details (appear once the full record has loaded) */}
            {landlord.some((r) => !!r.value) && (
              <>
                <Text style={s.sectionTitle}>Landlord details</Text>
                <InfoPanel rows={landlord} />
              </>
            )}

            {/* Documents */}
            <Text style={s.sectionTitle}>
              {docs.length > 1 ? "Documents" : "Document"}
            </Text>
            <View style={s.panel}>
              {docs.map((d, i) => (
                <Pressable
                  key={d.label}
                  disabled={!d.url}
                  onPress={() => openDoc(d)}
                  style={({ pressed }) => [
                    s.docRow,
                    i > 0 && s.detailDivider,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <DocThumb url={d.url} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.detailValue}>{d.label}</Text>
                    <Text style={s.detailLabel}>
                      {d.url ? "Tap to view it" : "Not uploaded"}
                    </Text>
                  </View>
                  {!!d.url && <Feather name="eye" size={18} color={C.ink} />}
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {!!err && (
            <Text style={{ fontFamily: F.m, fontSize: 12.5, color: C.red }}>
              {err}
            </Text>
          )}

          {k.verified ? (
            <View style={s.verifiedBanner}>
              <Feather name="check-circle" size={16} color={C.green} />
              <Text style={s.verifiedText}>This account is verified</Text>
            </View>
          ) : (
            <Pressable
              onPress={approve}
              disabled={busy}
              style={({ pressed }) => [s.approve, pressed && { opacity: 0.9 }]}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Feather name="check" size={17} color="#fff" />
                  <Text style={s.approveText}>Approve & verify KYC</Text>
                </>
              )}
            </Pressable>
          )}
        </View>
      </BottomSheet>

      {/* Document viewer: opened inside the app */}
      <Modal
        visible={!!viewing}
        animationType="fade"
        onRequestClose={() => setViewing(null)}
      >
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          <AuthBackground />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingHorizontal: 20,
              paddingTop: 48,
              paddingBottom: 14,
            }}
          >
            <IconBtn icon="x" size={40} onPress={() => setViewing(null)} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.s, fontSize: 10.5, color: C.mute }}>
                {k.name}
              </Text>
              <Text style={{ fontFamily: F.m, fontSize: 18, color: C.ink }}>
                {viewing?.title ?? "Document"}
              </Text>
            </View>
          </View>
          <View
            style={{
              flex: 1,
              margin: 20,
              marginTop: 4,
              borderRadius: 24,
              overflow: "hidden",
              backgroundColor: C.card,
              borderWidth: 1,
              borderColor: C.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {imgFailed || !viewing ? (
              <View style={{ alignItems: "center", gap: 10, padding: 30 }}>
                <Feather name="image" size={28} color={C.mute} />
                <Text
                  style={{
                    fontFamily: F.m,
                    fontSize: 13,
                    color: C.mute,
                    textAlign: "center",
                  }}
                >
                  This document can’t be displayed. The picture may have been
                  removed.
                </Text>
              </View>
            ) : (
              <Image
                source={{ uri: viewing.url }}
                style={{ width: "100%", height: "100%" }}
                contentFit="contain"
                onError={() => setImgFailed(true)}
              />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const makeS = (th: AppTheme) => {
  const C = makeC(th);
  return StyleSheet.create({
    /* Tabs */
    tabsRow: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 20,
      marginBottom: 14,
    },
    tab: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 14,
      height: 38,
      borderRadius: 19,
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.line,
    },
    tabActive: { backgroundColor: C.orange, borderColor: C.orange },
    tabText: { fontFamily: F.m, fontSize: 13, color: th.w(0.8) },
    tabTextActive: { fontFamily: F.s, color: "#FFFFFF" },
    tabCount: {
      minWidth: 20,
      height: 18,
      paddingHorizontal: 6,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: th.w(0.12),
    },
    tabCountActive: { backgroundColor: "rgba(255,255,255,0.28)" },
    tabCountText: { fontFamily: F.s, fontSize: 10.5, color: C.mute },

    /* Card */
    card: {
      backgroundColor: C.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: C.line,
      padding: 16,
      gap: 14,
    },
    cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    name: { fontFamily: F.b, fontSize: 15, color: C.ink },
    email: { fontFamily: F.r, fontSize: 12, color: C.mute, marginTop: 2 },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    chip: {
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      height: 28,
      borderRadius: 14,
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    chipText: {
      flexShrink: 1,
      fontFamily: F.s,
      fontSize: 11.5,
      color: th.accentText,
    },
    metaTime: { flexDirection: "row", alignItems: "center", gap: 5 },
    metaTimeText: { fontFamily: F.r, fontSize: 11.5, color: C.mute },
    actions: { flexDirection: "row", alignItems: "center", gap: 10 },
    reviewBtn: {
      flex: 1,
      height: 44,
      borderRadius: 22,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    reviewBtnPrimary: { backgroundColor: C.orange },
    reviewBtnGhost: {
      backgroundColor: th.w(0.08),
      borderWidth: 1,
      borderColor: C.line,
    },
    reviewText: { fontFamily: F.s, fontSize: 13, color: "#FFFFFF" },
    // the "View details" button has a pale background, so its text follows the theme (dark in light mode)
    reviewTextGhost: { color: C.ink },

    /* Sheet */
    sheetHead: { flexDirection: "row", alignItems: "center", gap: 12 },
    sheetEyebrow: { fontFamily: F.r, fontSize: 12, color: C.mute },
    sheetTitle: { fontFamily: F.b, fontSize: 18, color: C.ink },
    sectionTitle: {
      fontFamily: F.m,
      fontSize: 13,
      color: C.mute,
      marginTop: 2,
    },
    profile: { alignItems: "center", paddingVertical: 6 },
    profileName: { fontFamily: F.b, fontSize: 18, color: C.ink, marginTop: 10 },
    profileRole: {
      fontFamily: F.r,
      fontSize: 12.5,
      color: C.mute,
      marginTop: 3,
    },
    panel: {
      backgroundColor: C.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: C.line,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
    },
    detailDivider: { borderTopWidth: 1, borderTopColor: C.line },
    detailIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.16)",
    },
    detailLabel: { fontFamily: F.r, fontSize: 11, color: C.mute },
    detailValue: {
      fontFamily: F.s,
      fontSize: 13.5,
      color: C.ink,
      marginTop: 1,
    },
    docRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
    },
    verifiedBanner: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 52,
      borderRadius: 26,
      backgroundColor: th.greenSoft,
    },
    verifiedText: { fontFamily: F.s, fontSize: 13.5, color: C.green },
    approve: {
      height: 54,
      borderRadius: 27,
      backgroundColor: C.orange,
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    approveText: { fontFamily: F.b, fontSize: 15, color: "#FFFFFF" },
  });
};

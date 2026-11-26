import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Avatar, useC, Card, DeleteButton, F, Header, IconBtn, Pill, Screen, dateOf, naira } from "../../../components/admin/ui";
import { InspectionCard } from "../../../components/admin/inspection-card";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { adminApi, Inspection, Property } from "../../../lib/api/admin";
import { useAdmin } from "../../../store/admin-store";
import { useTheme } from '@/hooks/use-app-theme'

export default function UserDetails() {
  const C = useC()
  const { theme: t } = useTheme()
  const { id } = useLocalSearchParams<{ id: string }>();
  const { users, kyc, removeUser } = useAdmin();
  const user = users.find((u) => u.id === id);
  const status = kyc.find((k) => k.userId === id || (user && k.email === user.email));
  const [props, setProps] = useState<Property[]>([]);
  const [insp, setInsp] = useState<Inspection[]>([]);
  // pop-up used to confirm deleting this account (it asks for a reason)
  const { show: showDialog, dialog } = useAppDialog();

  const askDelete = () => {
    if (!user) return;
    showDialog({
      variant: "warning",
      title: "Delete this account?",
      message: `${user.name || "This"}’s account will be permanently removed. This action cannot be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      askReason: true,
      reasonPlaceholder: "Reason for deleting (required)",
      errorTitle: "Could not delete account",
      // the button shows a spinner until the server answers, then we leave this page
      onPrimary: async (reason) => {
        await removeUser(user.id, reason ?? "");
        router.back();
      },
      secondaryLabel: "Cancel",
    });
  };

  useEffect(() => { if (id) adminApi.propertiesByLandlord(id).then(setProps).catch(() => setProps([])); }, [id]);
  useEffect(() => { if (id) adminApi.inspectionsByLandlord(id).then(setInsp).catch(() => setInsp([])); }, [id]);

  if (!user) return <Screen><Header back title="User details" /><Text style={{ fontFamily: F.m, color: C.mute, padding: 24 }}>This user no longer exists.</Text>{dialog}</Screen>;
  const info = [["mail", "Email address", user.email], ["phone", "Phone number", user.phone], ["users", "User ID", user.id]] as const;

  // only landlords get these sections (or anyone who actually has listings or requests)
  const isLandlord = /landlord/i.test(user.role ?? "") || props.length > 0 || insp.length > 0;

  return (
    <Screen>
      <Header back eyebrow="User profile" title="User details" right={<IconBtn icon="trash-2" danger onPress={askDelete} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30, gap: 14 }}>
        <View style={{ backgroundColor: C.navy, borderRadius: 24, padding: 22, alignItems: "center", gap: 6 }}>
          <Avatar name={user.name} size={58} solid image={user.image} />
          <Text style={{ fontFamily: F.b, fontSize: 18, color: "#FFFFFF", marginTop: 6 }}>{user.name}</Text>
          <Text style={{ fontFamily: F.r, fontSize: 11.5, color: "rgba(255,255,255,0.7)" }}>{user.role ? `${user.role[0].toUpperCase()}${user.role.slice(1)} account` : "User account"}</Text>
          <View style={{ marginTop: 6 }}><Pill tone={status?.verified ? "verified" : "pending"} label={status ? (status.verified ? "KYC verified" : "KYC pending") : "No KYC yet"} /></View>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {[["business-outline", String(props.length), "Properties"], ["calendar", dateOf(user.joinedAt), "Joined"]].map(([ic, v, l]) => (
            <Card key={l} style={{ flex: 1, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: l === "Joined" ? C.orangeSoft : C.chip, alignItems: "center", justifyContent: "center" }}><Feather name={l === "Joined" ? "calendar" : "home"} size={16} color={l === "Joined" ? C.orange : C.ink} /></View>
              <View><Text style={{ fontFamily: F.b, fontSize: 15, color: C.ink }}>{v}</Text><Text style={{ fontFamily: F.r, fontSize: 11, color: C.mute }}>{l}</Text></View>
            </Card>
          ))}
        </View>
        <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink, marginTop: 6 }}>Contact information</Text>
        <Card>
          {info.map(([ic, l, v], i) => (
            <View key={l} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: C.chip, alignItems: "center", justifyContent: "center" }}><Feather name={ic} size={16} color={C.ink} /></View>
              <View style={{ flex: 1 }}><Text style={{ fontFamily: F.r, fontSize: 10.5, color: C.mute }}>{l}</Text><Text selectable style={{ fontFamily: l === "User ID" ? "Courier" : F.s, fontSize: 12.5, color: C.ink }}>{v || "—"}</Text></View>
            </View>
          ))}
        </Card>

        {isLandlord && (
          <>
            <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink, marginTop: 6 }}>Listed properties</Text>
            {props.length === 0 && <Text style={{ fontFamily: F.r, fontSize: 12.5, color: C.mute }}>This landlord has not listed any properties.</Text>}
            {props.map((p) => (
              <Pressable key={p.id} onPress={() => router.push(`/admin/property/${p.id}`)}>
                <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10 }}>
                  <View style={{ width: 48, height: 48, borderRadius: 10, overflow: "hidden", backgroundColor: C.chip }}>{!!p.image && <Image source={{ uri: p.image }} style={{ flex: 1 }} />}</View>
                  <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ fontFamily: F.s, fontSize: 13, color: C.ink }}>{p.title}</Text><Text style={{ fontFamily: F.r, fontSize: 11, color: C.mute }}>{naira(p.price)}/yr</Text></View>
                  <Feather name="chevron-right" size={16} color={C.ink} />
                </Card>
              </Pressable>
            ))}

            <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink, marginTop: 6 }}>Inspection requests{insp.length ? ` (${insp.length})` : ""}</Text>
            {insp.length === 0 && <Text style={{ fontFamily: F.r, fontSize: 12.5, color: C.mute }}>No one has requested an inspection yet.</Text>}
            {insp.map((i) => (
              <InspectionCard
                key={i.id}
                item={i}
                onPress={() => i.property?.id && router.push(`/admin/property/${i.property.id}` as any)}
              />
            ))}
          </>
        )}

        <DeleteButton label="Delete user account" onPress={askDelete} />
      </ScrollView>
      {dialog}
    </Screen>
  );
}
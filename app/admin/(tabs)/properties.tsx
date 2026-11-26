import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, RefreshControl, Text, View } from "react-native";
import {
  Avatar,
  Card,
  F,
  FixedTop,
  Header,
  IconBtn,
  Pill,
  Screen,
  Search,
  Segments,
  State,
  TopActions,
  naira,
  useC,
} from "../../../components/admin/ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { Property } from "../../../lib/api/admin";
import { useAdmin } from "../../../store/admin-store";

type StatusKey = "all" | "available" | "occupied";
type Owner = { id: string; name: string; image?: string };

/** One small icon + value, e.g. the bedroom count */
const Fact = ({ icon, text }: { icon: any; text: string }) => {
  const C = useC();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Feather name={icon} size={13} color={C.mute} />
      <Text style={{ fontFamily: F.s, fontSize: 11.5, color: C.ink }}>{text}</Text>
    </View>
  );
};

export default function PropertiesScreen() {
  const C = useC();
  const { properties, users, loading, error, load, removeProperty } = useAdmin();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusKey>("all");
  const [owner, setOwner] = useState<Owner | null>(null);
  const [pick, setPick] = useState(false);
  // pop-up used to confirm deleting a property (it asks for a reason)
  const { show: showDialog, dialog } = useAppDialog();

  const askDelete = (p: Property) =>
    showDialog({
      variant: "warning",
      title: "Delete this property?",
      message: `“${p.title}” will be permanently removed. This action cannot be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      askReason: true,
      reasonPlaceholder: "Reason for deleting (required)",
      errorTitle: "Could not delete property",
      // returns the promise: the button shows a spinner until the server answers
      onPrimary: (reason) => removeProperty(p.id, reason ?? ""),
      secondaryLabel: "Cancel",
    });

  const all = useMemo(
    () => (Array.isArray(properties) ? properties : []).filter((p): p is Property => !!p && !!p.id),
    [properties],
  );

  // only landlords that actually have a listing appear in the filter
  const owners = useMemo<Owner[]>(() => {
    const seen = new Map<string, Owner>();
    for (const p of all) {
      if (!p.landlordId || seen.has(p.landlordId)) continue;
      const u = users.find((x) => x.id === p.landlordId);
      seen.set(p.landlordId, {
        id: p.landlordId,
        name: p.landlordName || u?.name || "Unnamed landlord",
        image: u?.image,
      });
    }
    return [...seen.values()];
  }, [all, users]);

  const byOwner = owner ? all.filter((p) => p.landlordId === owner.id) : all;
  const counts = {
    all: byOwner.length,
    available: byOwner.filter((p) => p.available).length,
    occupied: byOwner.filter((p) => !p.available).length,
  };

  const needle = q.trim().toLowerCase();
  const rows = byOwner
    .filter((p) => (status === "all" ? true : status === "available" ? p.available : !p.available))
    .filter((p) => `${p.title} ${p.address} ${p.propertyType ?? ""}`.toLowerCase().includes(needle));

  return (
    <Screen>
      <FixedTop>
        <Header
          eyebrow={`${all.length} ${all.length === 1 ? "listing" : "listings"}`}
          title="Properties"
          right={<TopActions />}
        />
        <Search value={q} onChange={setQ} placeholder="Search by name, type or location" />
        <Segments
          value={status}
          onChange={(k) => setStatus(k as StatusKey)}
          items={[
            { key: "all", label: "All", count: counts.all },
            { key: "available", label: "Available", count: counts.available },
            { key: "occupied", label: "Occupied", count: counts.occupied },
          ]}
        />
      </FixedTop>

      <FlatList
        data={rows}
        keyExtractor={(p) => p.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 16 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.orange} />}
        ListHeaderComponent={
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: F.r, fontSize: 12, color: C.mute }}>
              {rows.length} {rows.length === 1 ? "property" : "properties"}
            </Text>
            <Pressable
              onPress={() => setPick(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                height: 36,
                paddingHorizontal: 12,
                borderRadius: 18,
                backgroundColor: owner ? C.orangeSoft : C.field,
                borderWidth: 1,
                borderColor: owner ? C.orange : C.line,
              }}
            >
              <Feather name="user" size={13} color={owner ? C.orange : C.ink} />
              <Text numberOfLines={1} style={{ maxWidth: 140, fontFamily: F.s, fontSize: 12, color: owner ? C.orange : C.ink }}>
                {owner?.name ?? "All landlords"}
              </Text>
              <Feather name="chevron-down" size={14} color={owner ? C.orange : C.ink} />
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <State
            loading={loading}
            error={error}
            empty
            emptyText={q || owner || status !== "all" ? "No properties match your filters." : "No properties have been listed yet."}
            retry={load}
            children={null}
          />
        }
        renderItem={({ item: p }) => {
          const ownerImage = users.find((u) => u.id === p.landlordId)?.image;
          const photos = p.images?.length ?? 0;
          return (
            <Pressable
              onPress={() => router.push(`/admin/property/${p.id}` as any)}
              style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
            >
              <Card style={{ overflow: "hidden" }}>
                {/* picture */}
                <View style={{ height: 190, backgroundColor: C.chip, alignItems: "center", justifyContent: "center" }}>
                  {p.image ? (
                    <Image source={{ uri: p.image }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={150} />
                  ) : (
                    <Feather name="image" size={30} color={C.mute} />
                  )}
                  <View style={{ position: "absolute", left: 12, top: 12 }}>
                    <Pill tone={p.available ? "available" : "occupied"} label={p.available ? "Available" : "Occupied"} />
                  </View>
                  {photos > 1 && (
                    <View
                      style={{
                        position: "absolute",
                        right: 12,
                        top: 12,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                        height: 26,
                        paddingHorizontal: 10,
                        borderRadius: 13,
                        backgroundColor: "rgba(17,23,38,0.72)",
                      }}
                    >
                      <Feather name="image" size={12} color="#FFFFFF" />
                      <Text style={{ fontFamily: F.s, fontSize: 11, color: "#FFFFFF" }}>{photos}</Text>
                    </View>
                  )}
                </View>

                {/* details */}
                <View style={{ padding: 14, gap: 10 }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontFamily: F.b, fontSize: 16, color: C.ink, textTransform: "capitalize" }}>
                        {p.title}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 }}>
                        <Feather name="map-pin" size={12} color={C.mute} />
                        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.r, fontSize: 12, color: C.mute }}>
                          {p.address}
                        </Text>
                      </View>
                    </View>
                    <IconBtn icon="trash-2" danger onPress={() => askDelete(p)} />
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                    <Fact icon="moon" text={`${p.bedrooms ?? 0} bed`} />
                    <Fact icon="droplet" text={`${p.bathrooms ?? 0} bath`} />
                    {!!p.area && <Fact icon="maximize" text={`${p.area.toLocaleString()} ft²`} />}
                  </View>

                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingTop: 12,
                      borderTopWidth: 1,
                      borderColor: C.line,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                      <Avatar name={p.landlordName || "Landlord"} size={28} image={ownerImage} />
                      <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.s, fontSize: 12, color: C.ink }}>
                        {p.landlordName || "Unknown landlord"}
                      </Text>
                    </View>
                    <Text style={{ fontFamily: F.b, fontSize: 16, color: C.orange }}>
                      {naira(p.price)}
                      <Text style={{ fontFamily: F.r, fontSize: 10.5, color: C.mute }}> / yr</Text>
                    </Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        }}
      />

      {/* landlord picker */}
      <Modal transparent visible={pick} animationType="fade" onRequestClose={() => setPick(false)}>
        <Pressable
          onPress={() => setPick(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 28 }}
        >
          <View style={{ backgroundColor: C.sheet, borderRadius: 22, padding: 8, maxHeight: "70%", borderWidth: 1, borderColor: C.line }}>
            <Text style={{ fontFamily: F.b, fontSize: 15, color: C.ink, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 }}>
              Filter by landlord
            </Text>
            <FlatList
              data={[{ id: "", name: "All landlords" } as Owner, ...owners]}
              keyExtractor={(o) => o.id || "all"}
              renderItem={({ item: o }) => {
                const selected = (owner?.id ?? "") === o.id;
                return (
                  <Pressable
                    onPress={() => {
                      setOwner(o.id ? o : null);
                      setPick(false);
                    }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, backgroundColor: selected ? C.orangeSoft : "transparent" }}
                  >
                    {o.id ? (
                      <Avatar name={o.name} size={32} image={o.image} />
                    ) : (
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.chip, alignItems: "center", justifyContent: "center" }}>
                        <Feather name="users" size={15} color={C.ink} />
                      </View>
                    )}
                    <Text numberOfLines={1} style={{ fontFamily: F.s, fontSize: 13.5, color: C.ink, flex: 1 }}>
                      {o.name}
                    </Text>
                    {selected && <Feather name="check" size={16} color={C.orange} />}
                  </Pressable>
                );
              }}
            />
          </View>
        </Pressable>
      </Modal>

      {dialog}
    </Screen>
  );
}
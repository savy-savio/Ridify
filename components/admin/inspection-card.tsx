import { Feather } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { Avatar, Card, F, Pill, naira, useC, whenOf } from "./ui";
import type { Inspection } from "../../lib/api/admin";

/** One inspection request: the property, who asked to inspect it, and when. */
export function InspectionCard({ item, onPress }: { item: Inspection; onPress?: () => void }) {
  const C = useC();
  const p = item.property;
  const who = item.inspector;
  const tappable = !!onPress && !!p?.id;

  return (
    <Pressable
      disabled={!tappable}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
    >
      <Card style={{ padding: 14, gap: 12 }}>
        {/* property */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.orangeSoft, alignItems: "center", justifyContent: "center" }}>
            <Feather name="home" size={19} color={C.orange} />
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.b, fontSize: 14.5, color: C.ink, textTransform: "capitalize" }}>
              {p?.title ?? "Property unavailable"}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 3 }}>
              <Feather name="map-pin" size={11} color={C.mute} />
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.r, fontSize: 11.5, color: C.mute }}>
                {p?.address ?? "—"}
              </Text>
            </View>
          </View>
          {!!p && <Pill tone={p.available ? "available" : "occupied"} label={p.available ? "Available" : "Occupied"} />}
        </View>

        {!!p && (p.price > 0 || !!p.type) && (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            {p.price > 0 ? (
              <Text style={{ fontFamily: F.b, fontSize: 15, color: C.orange }}>
                {naira(p.price)}
                <Text style={{ fontFamily: F.r, fontSize: 10.5, color: C.mute }}> / yr</Text>
              </Text>
            ) : <View />}
            {!!p.type && (
              <View style={{ backgroundColor: C.chip, paddingHorizontal: 10, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: F.s, fontSize: 10.5, color: C.ink }}>{p.type}</Text>
              </View>
            )}
          </View>
        )}

        {/* who asked */}
        <View style={{ backgroundColor: C.chip, borderRadius: 16, padding: 12, gap: 10 }}>
          <Text style={{ fontFamily: F.s, fontSize: 10.5, color: C.mute }}>Requested by</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Avatar name={who?.name ?? "Unknown"} size={36} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.s, fontSize: 13, color: C.ink }}>{who?.name ?? "Unknown inspector"}</Text>
              {!!who?.email && <Text numberOfLines={1} style={{ fontFamily: F.r, fontSize: 11.5, color: C.mute, marginTop: 1 }}>{who.email}</Text>}
            </View>
          </View>
          {!!who?.phone && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Feather name="phone" size={12} color={C.orange} />
              <Text selectable style={{ fontFamily: F.r, fontSize: 12, color: C.ink }}>{who.phone}</Text>
            </View>
          )}
        </View>

        {/* when */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Feather name="clock" size={12} color={C.mute} />
          <Text style={{ fontFamily: F.r, fontSize: 11.5, color: C.mute }}>Requested {whenOf(item.createdAt)}</Text>
        </View>
      </Card>
    </Pressable>
  );
}
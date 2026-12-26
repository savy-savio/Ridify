import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { ReactNode, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, F, useC } from "./ui";

type FeatherName = React.ComponentProps<typeof Feather>["name"];

/** A titled card for the admin rental screens */
export const Section = ({
  icon,
  title,
  children,
}: {
  icon: FeatherName;
  title: string;
  children: ReactNode;
}) => {
  const C = useC();
  return (
    <Card style={{ padding: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: C.orangeSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name={icon} size={16} color={C.orange} />
        </View>
        <Text style={{ fontFamily: F.b, fontSize: 15, color: C.ink }}>{title}</Text>
      </View>
      {children}
    </Card>
  );
};

/** label on the left, value on the right; nothing is drawn when there is no value */
export const InfoRow = ({ label, value }: { label: string; value?: string | number | null }) => {
  const C = useC();
  if (value === undefined || value === null || value === "") return null;
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 14,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: C.line,
      }}
    >
      <Text style={{ width: "36%", fontFamily: F.r, fontSize: 12, color: C.mute }}>{label}</Text>
      <Text style={{ flex: 1, fontFamily: F.s, fontSize: 13, lineHeight: 19, color: C.ink }}>
        {String(value)}
      </Text>
    </View>
  );
};

/** A picture that opens full screen when tapped (used for the ID and selfie) */
export const PhotoPreview = ({
  uri,
  label,
  height = 190,
}: {
  uri?: string;
  label: string;
  height?: number;
}) => {
  const C = useC();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: F.s, fontSize: 12, color: C.mute, marginBottom: 8 }}>{label}</Text>
      {uri ? (
        <>
          <Pressable onPress={() => setOpen(true)}>
            <Image
              source={{ uri }}
              style={{ width: "100%", height, borderRadius: 16, backgroundColor: C.chip }}
              contentFit="cover"
              transition={150}
            />
            <View
              style={{
                position: "absolute",
                right: 8,
                bottom: 8,
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: "rgba(0,0,0,0.55)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="maximize-2" size={14} color="#fff" />
            </View>
          </Pressable>
          <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
            <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.94)" }}>
              <SafeAreaView style={{ flex: 1 }}>
                <Pressable
                  onPress={() => setOpen(false)}
                  style={{ alignSelf: "flex-end", padding: 16 }}
                  accessibilityLabel="Close"
                >
                  <Feather name="x" size={26} color="#fff" />
                </Pressable>
                <Image
                  source={{ uri }}
                  style={{ flex: 1, marginHorizontal: 12, marginBottom: 12 }}
                  contentFit="contain"
                />
              </SafeAreaView>
            </View>
          </Modal>
        </>
      ) : (
        <View
          style={{
            height,
            borderRadius: 16,
            backgroundColor: C.chip,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="image" size={22} color={C.mute} />
          <Text style={{ fontFamily: F.r, fontSize: 11, color: C.mute, marginTop: 6 }}>
            Not provided
          </Text>
        </View>
      )}
    </View>
  );
};

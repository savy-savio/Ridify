import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AUTH } from "../auth/auth-ui";

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/**
 * The other person's profile picture; their initials when they have none
 * (or the picture cannot be loaded).
 */
export const ChatAvatar = ({
  name,
  image,
  size = 48,
}: {
  name: string;
  image?: string;
  size?: number;
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);

  const box = { width: size, height: size, borderRadius: size / 2 };

  if (image && !failed) {
    return (
      <Image
        source={{ uri: image }}
        style={[box, styles.photo]}
        contentFit="cover"
        onError={() => setFailed(true)}
        accessibilityLabel={name}
      />
    );
  }
  return (
    <View style={[box, styles.fallback]}>
      <Text style={[styles.initials, { fontSize: Math.round(size * 0.32) }]}>
        {getInitials(name) || "?"}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  photo: { backgroundColor: "rgba(127,127,127,0.15)" },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  initials: { fontFamily: "PlusJakartaSans-Bold", color: AUTH.orange },
});

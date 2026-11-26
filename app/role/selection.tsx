import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AUTH, AuthScreen, PrimaryButton } from "../../components/auth/auth-ui";
import { useOnboardingStore } from "../../store/onboarding-store";

type Choice = "home" | "work";

const OPTIONS: {
  id: Choice;
  title: string;
  icon: keyof typeof Feather.glyphMap;
  image: number;
  tags: string[];
}[] = [
  {
    id: "home",
    title: "Find a Home",
    icon: "home",
    image: require("../../assets/role/find-home.jpg"),
    tags: ["Landlord", "Property agent"],
  },
  {
    id: "work",
    title: "Find Work",
    icon: "briefcase",
    image: require("../../assets/role/find-work.jpg"),
    tags: ["Artisan", "Job agent"],
  },
];

const Selection = () => {
  const [selected, setSelected] = useState<Choice | null>(null);

  const handleContinue = () => {
    if (!selected) return;
    // saved on the phone once the user is signed in
    useOnboardingStore.getState().setSearchingFor(selected);
    router.push(
      selected === "home" ? "/role/homeroleselection" : "/role/workroleselection",
    );
  };

  return (
    <AuthScreen
      title="What are you looking for today?"
      subtitle="Pick one to personalise your experience. You can switch anytime."
      headerLeft={
        <View style={styles.stepPill}>
          <Text style={styles.stepText}>STEP 1 OF 2</Text>
        </View>
      }
      footer={
        <View style={styles.footer}>
          <View style={styles.verified}>
            <Feather name="check-circle" size={16} color="#4ADE80" />
            <Text style={styles.verifiedText}>
              All partners on Ridify are verified
            </Text>
          </View>
          <PrimaryButton
            label="Continue"
            onPress={handleContinue}
            disabled={!selected}
          />
        </View>
      }
    >
      <View style={styles.cards}>
        {OPTIONS.map((option) => {
          const isSelected = selected === option.id;
          return (
            <Pressable
              key={option.id}
              style={styles.card}
              onPress={() => setSelected(option.id)}
            >
              {/* 1. The photo fills the whole card */}
              <Image
                source={option.image}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />

              {/* 2. A dark tint so the white text is easy to read */}
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: isSelected
                      ? "rgba(14,19,31,0.35)"
                      : "rgba(14,19,31,0.55)",
                  },
                ]}
              />

              {/* 3. Icon, tick, title and tags */}
              <View style={styles.cardContent}>
                <View style={styles.cardTop}>
                  <View
                    style={[styles.iconCircle, isSelected && styles.iconCircleSelected]}
                  >
                    <Feather name={option.icon} size={24} color={AUTH.white} />
                  </View>
                  <View style={[styles.radio, isSelected && styles.radioSelected]}>
                    {isSelected && (
                      <Feather name="check" size={14} color={AUTH.white} />
                    )}
                  </View>
                </View>

                <View>
                  <Text style={styles.cardTitle}>{option.title}</Text>
                  <View style={styles.tags}>
                    {option.tags.map((tag) => (
                      <View
                        key={tag}
                        style={[styles.tag, isSelected && styles.tagSelected]}
                      >
                        <Text style={styles.tagText}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>

              {/* 4. Orange outline when picked (drawn on top of the photo) */}
              <View
                pointerEvents="none"
                style={[styles.cardBorder, isSelected && styles.cardBorderSelected]}
              />
            </Pressable>
          );
        })}
      </View>
    </AuthScreen>
  );
};

export default Selection;

const styles = StyleSheet.create({
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  stepText: {
    color: AUTH.orange,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 12,
    letterSpacing: 1.5,
  },

  cards: { marginTop: 28, gap: 16 },

  card: {
    height: 210,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: AUTH.navyBottom,
  },
  cardContent: {
    flex: 1,
    padding: 18,
    justifyContent: "space-between",
  },
  cardBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: "transparent",
  },
  cardBorderSelected: {
    borderColor: AUTH.orange,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  iconCircleSelected: { backgroundColor: AUTH.orange },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.7)",
  },
  radioSelected: {
    borderColor: AUTH.orange,
    backgroundColor: AUTH.orange,
  },
  cardTitle: {
    color: AUTH.white,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 24,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  tag: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  tagSelected: { backgroundColor: "rgba(255,133,0,0.55)" },
  tagText: {
    color: AUTH.white,
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 13,
  },

  footer: { paddingTop: 28, gap: 18 },
  verified: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  verifiedText: {
    color: AUTH.muted,
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 13,
  },
});
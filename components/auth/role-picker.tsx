import { Feather } from "@expo/vector-icons";
import React, { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AUTH, AuthScreen, PrimaryButton } from "./auth-ui";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

export interface RoleOption<T extends string> {
  id: T;
  title: string;
  description: string;
  icon: keyof typeof Feather.glyphMap;
  /** Shows the small KYC tag (the role needs ID verification) */
  kyc: boolean;
}

interface RolePickerProps<T extends string> {
  roles: RoleOption<T>[];
  selected: T | null;
  onSelect: (id: T) => void;
  onContinue: () => void;
  submitting?: boolean;
  /** Extra content under the role cards (e.g. the trade picker for artisans) */
  children?: ReactNode;
  /** Keeps Continue off even when a role is selected */
  continueDisabled?: boolean;
}

/** The "Who are you?" screen. Each role screen only supplies its own roles and what happens next. */
export function RolePicker<T extends string>({
  roles,
  selected,
  onSelect,
  onContinue,
  submitting = false,
  children,
  continueDisabled = false,
}: RolePickerProps<T>) {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
    <AuthScreen
      title="Who are you?"
      subtitle="Choose the role that best describes you. This tailors your dashboard."
      headerRight={
        <View style={styles.stepPill}>
          <Text style={styles.stepText}>STEP 2 OF 2</Text>
        </View>
      }
      footer={
        <View style={styles.footer}>
          <View style={styles.verified}>
            <Feather name="shield" size={16} color={t.green} />
            <Text style={styles.verifiedText}>
              All partners on Ridify are ID verified
            </Text>
          </View>
          <PrimaryButton
            label="Continue"
            onPress={onContinue}
            disabled={!selected || continueDisabled}
            loading={submitting}
          />
        </View>
      }
    >
      <View style={styles.cards}>
        {roles.map((role) => {
          const isSelected = selected === role.id;
          return (
            <Pressable
              key={role.id}
              style={[styles.card, isSelected && styles.cardSelected]}
              onPress={() => onSelect(role.id)}
            >
              <View style={[styles.iconCircle, isSelected && styles.iconCircleSelected]}>
                <Feather name={role.icon} size={22} color={isSelected ? "#FFFFFF" : t.text} />
              </View>

              <View style={styles.cardText}>
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle}>{role.title}</Text>
                  {role.kyc && (
                    <View style={styles.kycBadge}>
                      <Text style={styles.kycText}>KYC</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cardDescription}>{role.description}</Text>
              </View>

              <View style={[styles.radio, isSelected && styles.radioSelected]}>
                {isSelected && <Feather name="check" size={14} color={AUTH.white} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      {children}
    </AuthScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  stepText: {
    color: t.accentText,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 12,
    letterSpacing: 1.5,
  },

  cards: { marginTop: 28, gap: 14 },

  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: t.fill,
    borderWidth: 1.5,
    borderColor: t.w(0.08),
  },
  cardSelected: {
    borderColor: AUTH.orange,
    backgroundColor: "rgba(255,133,0,0.10)",
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.w(0.12),
  },
  iconCircleSelected: { backgroundColor: AUTH.orange },
  cardText: { flex: 1 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  cardTitle: {
    color: t.text,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 17,
  },
  kycBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "rgba(255,133,0,0.18)",
  },
  kycText: {
    color: t.accentText,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 11,
    letterSpacing: 0.8,
  },
  cardDescription: {
    marginTop: 4,
    color: t.w(0.55),
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    lineHeight: 19,
  },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: t.w(0.35),
  },
  radioSelected: {
    borderColor: AUTH.orange,
    backgroundColor: AUTH.orange,
  },

  footer: { paddingTop: 28, gap: 18 },
  verified: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  verifiedText: {
    color: t.w(0.55),
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 13,
  },
});
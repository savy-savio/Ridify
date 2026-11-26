import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AUTH } from "../../components/auth/auth-ui";
import { RoleOption, RolePicker } from "../../components/auth/role-picker";
import { useAppDialog } from "../../components/ui/app-dialog";
import { ARTISAN_CATEGORIES } from "../../lib/artisan-categories";
import {
  getPostLoginDestination,
  isRoleSelectionRoute,
} from "../../lib/post-login-route";
import { useAuthStore } from "../../store/auth-store";
import { useOnboardingStore } from "../../store/onboarding-store";
import { useRole } from "../context/rolecontext";
import { useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

type RoleId = "work" | "artisan" | "employer";

const ROLES: RoleOption<RoleId>[] = [
  {
    id: "work",
    title: "Looking for Work",
    description: "Find verified artisan and skilled jobs",
    icon: "briefcase",
    kyc: false,
  },
  {
    id: "artisan",
    title: "Artisan / Skilled Worker",
    description: "Verify your trade and showcase your skills",
    icon: "shield",
    kyc: true,
  },
  {
    id: "employer",
    title: "Job Agent / Employer",
    description: "Post jobs and hire talent",
    icon: "users",
    kyc: true,
  },
];

const WorkRoleSelection = () => {
  const styles = useThemedStyles(makeStyles);
  const [selected, setSelected] = useState<RoleId | null>(null);
  // the trade an artisan picks, as the server spells it (e.g. "Plumber")
  const [trade, setTrade] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { setRole } = useRole();
  const { show: showDialog, dialog } = useAppDialog();

  const isArtisan = selected === "artisan";

  const handleContinue = async () => {
    if (!selected || submitting) return;
    // the server needs the trade for artisans
    if (isArtisan && !trade) return;

    setRole(selected);
    // saved on the phone after the user signs in
    useOnboardingStore.getState().setRole(selected);
    useOnboardingStore.getState().setArtisanCategory(isArtisan ? trade : null);

    // first-time onboarding (no account yet): same flow as before
    if (!useAuthStore.getState().token) {
      router.push("/create-account");
      return;
    }

    // already signed in: save now, then go to the Jobs page
    setSubmitting(true);
    const failure = await useOnboardingStore.getState().syncToServer();
    setSubmitting(false);
    const { href } = await getPostLoginDestination();
    // still no saved role (e.g. no connection): stay here instead of looping
    if (isRoleSelectionRoute(href)) {
      showDialog({
        variant: "error",
        title: "Could not save your choice",
        message: failure ?? "Please check your connection and try again.",
        primaryLabel: "OK",
      });
      return;
    }
    router.replace(href);
  };

  return (
    <>
      <RolePicker
        roles={ROLES}
        selected={selected}
        onSelect={setSelected}
        onContinue={handleContinue}
        submitting={submitting}
        continueDisabled={isArtisan && !trade}
      >
        {isArtisan && (
          <View style={styles.tradeBox}>
            <Text style={styles.tradeTitle}>What is your trade?</Text>
            <Text style={styles.tradeHint}>
              Pick the one that fits you best. Clients find you by this.
            </Text>
            <View style={styles.chips}>
              {ARTISAN_CATEGORIES.map((c) => {
                const active = trade === c.api;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setTrade(c.api)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </RolePicker>
      {dialog}
    </>
  );
};

export default WorkRoleSelection;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    tradeBox: { marginTop: 24 },
    tradeTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    tradeHint: {
      marginTop: 4,
      marginBottom: 12,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12.5,
      color: t.muted,
    },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
      paddingHorizontal: 14,
      height: 38,
      borderRadius: 19,
      borderWidth: 1.5,
      borderColor: t.w(0.12),
      backgroundColor: t.fill,
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: {
      borderColor: AUTH.orange,
      backgroundColor: "rgba(255,133,0,0.10)",
    },
    chipText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12.5,
      color: t.text,
    },
    chipTextActive: { color: t.accentText },
  });
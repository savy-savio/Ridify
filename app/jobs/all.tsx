import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import OpenJobsSection from "../../components/jobs/open-jobs-section";
import { allJobsKey } from "../../lib/api/queries/job";
import { userDashboardKey } from "../../lib/api/queries/userProperties";

const ORANGE = AUTH.orange;

/**
 * Every open job, on a page of its own (not inside a dashboard's tabs).
 * The adverts open this, so a renter or a home-hunter can browse jobs
 * without being switched into another dashboard.
 */
export default function AllJobsPage() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      // the list reads the dashboard and the all-jobs call: refresh both
      await Promise.all([
        qc.invalidateQueries({ queryKey: userDashboardKey }),
        qc.invalidateQueries({ queryKey: allJobsKey }),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityLabel="Go back"
          >
            <Feather name="chevron-left" size={20} color={t.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Jobs</Text>
            <Text style={styles.subtitle}>Open positions from employers</Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={ORANGE}
            />
          }
        >
          <OpenJobsSection />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.06),
    },
    title: { fontFamily: "PlusJakartaSans-Bold", fontSize: 20, color: t.text },
    subtitle: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 },
  });

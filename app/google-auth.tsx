import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { AUTH } from "../components/auth/auth-ui";

/**
 * The server sends the browser to ridify://google-auth?token=... when Google is done.
 * The sign-in code reads that link itself, so this screen only has to step aside
 * instead of showing "page not found".
 */
export default function GoogleAuthReturn() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/welcome");
  }, []);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={AUTH.orange} />
    </View>
  );
}
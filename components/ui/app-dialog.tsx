import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { getErrorMessage } from "../../lib/api/client";

export type DialogVariant = "success" | "error" | "warning" | "info";

export interface AppDialogProps {
  visible: boolean;
  /** Decides the icon and its colour. Default: "info". */
  variant?: DialogVariant;
  title: string;
  message?: string;
  /** Main button text. Default: "OK". */
  primaryLabel?: string;
  /** Paints the main button red (for things like "Discard" or "Delete") */
  primaryDestructive?: boolean;
  /** Shows a spinner on the main button and blocks closing */
  loading?: boolean;
  /** Shows a text box the user must fill in. Its text is passed to onPrimary. */
  askReason?: boolean;
  reasonPlaceholder?: string;
  onPrimary: (reason?: string) => void;
  /** When set, a second (quiet) button is shown, e.g. "Cancel" */
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Shows a small close (X) icon in the top-right corner */
  showClose?: boolean;
  /** Runs when the X, the backdrop or the Android back button is pressed (only when showClose is on) */
  onClose?: () => void;
}

const ICONS: Record<DialogVariant, React.ComponentProps<typeof Feather>["name"]> = {
  success: "check",
  error: "x",
  warning: "alert-triangle",
  info: "info",
};

/**
 * A rounded, centred pop-up that replaces Alert.alert.
 * Tapping outside it, or the Android back button, closes it when showClose is on;
 * otherwise it does the "secondary" action when there is one, or the "primary" one.
 */
export function AppDialog({
  visible,
  variant = "info",
  title,
  message,
  primaryLabel = "OK",
  primaryDestructive,
  loading,
  askReason,
  reasonPlaceholder = "Reason (required)",
  onPrimary,
  secondaryLabel,
  onSecondary,
  showClose,
  onClose,
}: AppDialogProps) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [mounted, setMounted] = useState(visible);
  const backdrop = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0)).current; // icon bounces in
  const ring = useRef(new Animated.Value(0)).current; // ripple ring around the icon
  const wiggle = useRef(new Animated.Value(0)).current; // shake (error) / wobble (warning)
  const content = useRef(new Animated.Value(0)).current; // title, message, buttons slide up
  const [reason, setReason] = useState("");
  const [reasonMissing, setReasonMissing] = useState(false);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      // start every animation from the beginning
      setReason("");
      setReasonMissing(false);
      iconScale.setValue(0);
      ring.setValue(0);
      wiggle.setValue(0);
      content.setValue(0);

      const move = (to: number, ms = 70) =>
        Animated.timing(wiggle, { toValue: to, duration: ms, useNativeDriver: true });

      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(pop, {
          toValue: 1,
          speed: 18,
          bounciness: 6,
          useNativeDriver: true,
        }),
        // 1) the icon bounces in
        Animated.sequence([
          Animated.delay(110),
          Animated.spring(iconScale, {
            toValue: 1,
            friction: variant === "success" ? 3.5 : 5,
            tension: 130,
            useNativeDriver: true,
          }),
        ]),
        // 2) a soft ring ripples out of it
        Animated.sequence([
          Animated.delay(240),
          Animated.timing(ring, {
            toValue: 1,
            duration: 900,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        // 3) errors shake, warnings wobble
        Animated.sequence([
          Animated.delay(330),
          variant === "error" || variant === "warning"
            ? Animated.sequence([move(1), move(-1), move(0.7), move(-0.7), move(0.35), move(0)])
            : Animated.delay(0),
        ]),
        // 4) the text and buttons slide up
        Animated.sequence([
          Animated.delay(180),
          Animated.timing(content, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(backdrop, { toValue: 0, duration: 150, useNativeDriver: true }),
        Animated.timing(pop, { toValue: 0, duration: 150, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!mounted) return null;

  const tone = {
    success: { color: t.green, soft: t.greenSoft },
    error: { color: t.red, soft: t.redSoft },
    warning: { color: t.amber, soft: t.amberSoft },
    info: { color: t.blue, soft: t.blueSoft },
  }[variant];

  const dismiss = () => {
    if (loading) return;
    if (showClose && onClose) onClose();
    else if (secondaryLabel && onSecondary) onSecondary();
    else if (!askReason) onPrimary();
  };

  const submit = () => {
    if (askReason) {
      const text = reason.trim();
      if (!text) {
        setReasonMissing(true);
        return;
      }
      onPrimary(text);
      return;
    }
    onPrimary();
  };

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const ringScale = ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] });
  const ringOpacity = ring.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.4, 0] });
  const contentLift = content.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  // errors slide side to side, warnings rock from side to side
  const shakeX = wiggle.interpolate({ inputRange: [-1, 1], outputRange: [-9, 9] });
  const rock = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ["-14deg", "14deg"] });
  const iconMotion =
    variant === "error"
      ? [{ translateX: shakeX }]
      : variant === "warning"
        ? [{ rotate: rock }]
        : [];

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <KeyboardAvoidingView style={styles.root} behavior="padding">
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} />
        </Animated.View>

        <Animated.View
          style={[styles.card, { opacity: pop, transform: [{ scale }] }]}
          accessibilityViewIsModal
        >
          {/* close (X) icon */}
          {!!showClose && (
            <Pressable
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              onPress={dismiss}
              disabled={loading}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Feather name="x" size={16} color={t.muted} />
            </Pressable>
          )}

          <View style={styles.iconSlot}>
            {/* ripple ring */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.iconWrap,
                styles.ring,
                { backgroundColor: tone.color, opacity: ringOpacity, transform: [{ scale: ringScale }] },
              ]}
            />
            <Animated.View
              style={[
                styles.iconWrap,
                { backgroundColor: tone.soft, transform: [{ scale: iconScale }, ...iconMotion] },
              ]}
            >
              <View style={[styles.iconDot, { backgroundColor: tone.color }]}>
                <Feather name={ICONS[variant]} size={22} color="#FFFFFF" />
              </View>
            </Animated.View>
          </View>

          <Animated.View
            style={[
              styles.body,
              { opacity: content, transform: [{ translateY: contentLift }] },
            ]}
          >
          <Text style={styles.title}>{title}</Text>
          {!!message && <Text style={styles.message}>{message}</Text>}

          {askReason && (
            <View style={styles.reasonWrap}>
              <TextInput
                value={reason}
                onChangeText={(v) => {
                  setReason(v);
                  if (reasonMissing) setReasonMissing(false);
                }}
                placeholder={reasonPlaceholder}
                placeholderTextColor={t.placeholder}
                selectionColor={t.orange}
                multiline
                editable={!loading}
                textAlignVertical="top"
                style={[styles.reasonInput, reasonMissing && { borderColor: t.red }]}
              />
              {reasonMissing && <Text style={styles.reasonError}>Please give a reason.</Text>}
            </View>
          )}

          <View style={[styles.actions, secondaryLabel ? styles.actionsRow : null]}>
            {!!secondaryLabel && (
              <Pressable
                style={({ pressed }) => [
                  styles.button,
                  styles.buttonSecondary,
                  secondaryLabel ? styles.buttonFlex : null,
                  pressed && styles.pressed,
                ]}
                disabled={loading}
                onPress={() => (onSecondary ? onSecondary() : onPrimary())}
              >
                <Text
                  style={styles.secondaryText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {secondaryLabel}
                </Text>
              </Pressable>
            )}
            <Pressable
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: primaryDestructive ? t.red : t.orange },
                secondaryLabel ? styles.buttonFlex : null,
                pressed && styles.pressed,
              ]}
              disabled={loading}
              onPress={submit}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text
                  style={styles.primaryText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {primaryLabel}
                </Text>
              )}
            </Pressable>
          </View>
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    root: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
    scrim: { backgroundColor: t.isDark ? "rgba(5,10,20,0.72)" : "rgba(10,20,40,0.5)" },
    card: {
      width: "100%",
      maxWidth: 380,
      alignItems: "center",
      backgroundColor: t.sheet,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: t.cardBorder,
      paddingHorizontal: 24,
      paddingTop: 28,
      paddingBottom: 22,
      shadowColor: "#000000",
      shadowOpacity: 0.25,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: 14,
    },
    closeButton: {
      position: "absolute",
      top: 14,
      right: 14,
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.fill,
      zIndex: 10,
    },
    iconSlot: { width: 84, height: 84, marginBottom: 18, alignItems: "center", justifyContent: "center" },
    iconWrap: {
      width: 84,
      height: 84,
      borderRadius: 42,
      alignItems: "center",
      justifyContent: "center",
    },
    ring: { position: "absolute" },
    body: { width: "100%", alignItems: "center" },
    iconDot: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 18,
      lineHeight: 24,
      color: t.text,
      textAlign: "center",
    },
    message: {
      marginTop: 8,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13.5,
      lineHeight: 21,
      color: t.muted,
      textAlign: "center",
    },
    reasonWrap: { width: "100%", marginTop: 16 },
    reasonInput: {
      minHeight: 84,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.w(0.05),
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13.5,
      color: t.text,
    },
    reasonError: {
      marginTop: 6,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12,
      color: t.red,
    },
    actions: { width: "100%", marginTop: 24 },
    actionsRow: { flexDirection: "row", gap: 12 },
    button: {
      height: 50,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 18,
    },
    buttonFlex: { flex: 1 },
    buttonSecondary: { backgroundColor: t.fill },
    pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
    primaryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14.5,
      color: "#FFFFFF",
      textAlign: "center",
    },
    secondaryText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 14.5,
      color: t.text,
      textAlign: "center",
    },
  });

/* ------------------------------------------------------------------ */
/* Easy way to use it on any screen                                    */
/* ------------------------------------------------------------------ */
export type DialogConfig = Omit<
  AppDialogProps,
  "visible" | "onPrimary" | "onSecondary" | "onClose" | "loading"
> & {
  /**
   * Runs when the main button is pressed.
   * - Normal function: the dialog closes, then it runs.
   * - async function (returns a promise): the dialog stays open with a spinner on the
   *   button until it finishes, then closes. If it throws, an error dialog is shown
   *   with the error's message.
   */
  onPrimary?: (reason?: string) => void | Promise<unknown>;
  /** Title of the error dialog shown when an async onPrimary fails */
  errorTitle?: string;
  /** Runs after the dialog closes, when the second button is pressed */
  onSecondary?: () => void;
};

/**
 * const { show, dialog } = useAppDialog();
 *   show({ variant: "error", title: "Oops", message: "Try again" });
 *   ...
 *   return (<View> ...your screen... {dialog} </View>);
 *
 * Add `showClose: true` to show an X icon in the corner that just closes the dialog.
 */
export function useAppDialog() {
  const [state, setState] = useState<DialogConfig & { visible: boolean }>({
    visible: false,
    title: "",
  });
  const [busy, setBusy] = useState(false);
  const shown = useRef(0); // counts show() calls, so a dialog opened by a button is not closed again

  const show = useCallback((config: DialogConfig) => {
    shown.current += 1;
    setState({ ...config, visible: true });
  }, []);
  const close = useCallback(() => setState((s) => ({ ...s, visible: false })), []);

  const handlePrimary = async (reason?: string) => {
    if (busy) return;
    const before = shown.current;
    const result = state.onPrimary?.(reason);

    if (result && typeof (result as Promise<unknown>).then === "function") {
      setBusy(true);
      try {
        await result;
        close();
      } catch (e) {
        show({
          variant: "error",
          title: state.errorTitle ?? "Something went wrong",
          message: getErrorMessage(e),
          primaryLabel: "OK",
        });
      } finally {
        setBusy(false);
      }
    } else if (shown.current === before) {
      close(); // the button did not open another dialog, so close this one
    }
  };

  const dialog = (
    <AppDialog
      {...state}
      loading={busy}
      onPrimary={handlePrimary}
      onSecondary={() => {
        close();
        state.onSecondary?.();
      }}
      onClose={close}
    />
  );
  return { show, close, dialog };
}
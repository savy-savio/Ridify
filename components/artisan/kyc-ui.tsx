import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  LayoutAnimation,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthBackground } from "../auth/auth-ui";

/* -------------------------------- Colours -------------------------------- */
// Same dark look as the sign-in / sign-up pages
// bottom of the auth gradient: the footer and its fade use this so no band shows
export const ORANGE = "#FF8500";

const TOTAL_STEPS = 4;

/**
 * Put your support email here (e.g. "support@yourdomain.com") to show
 * "Need help? Contact support" under the buttons on screens that ask for it.
 * Leave it empty to hide the line.
 */
export const SUPPORT_EMAIL = "";

/* ------------------------------- Background ------------------------------ */
/**
 * The exact same background as the sign-in / sign-up pages
 * (navy gradient with the soft warm and blue glows).
 */
export const KycBackground = () => {
  const { theme: t } = useTheme();
  return (
    <>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />
    </>
  );
};

/* --------------------------------- Header -------------------------------- */
export const KycHeader = ({
  step,
  onBack,
  heading = "Artisan verification",
  backFallback = "/role/workroleselection",
  headerRight,
}: {
  step: number;
  onBack?: () => void;
  heading?: string;
  backFallback?: Href;
  /** Replaces the empty space on the right of the header (e.g. a close button) */
  headerRight?: ReactNode;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const goBack = () => {
    if (onBack) return onBack();
    if (router.canGoBack()) router.back();
    else router.replace(backFallback);
  };

  return (
    <>
      <View style={styles.header}>
        <Pressable
          onPress={goBack}
          style={styles.backCircle}
          accessibilityLabel="Go back"
        >
          <Feather name="chevron-left" size={22} color={t.text} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{heading}</Text>
          <Text style={styles.headerSub}>
            Step {step} of {TOTAL_STEPS}
          </Text>
        </View>
        {headerRight ?? <View style={styles.backCircleSpacer} />}
      </View>

      <View style={styles.progressRow}>
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <View
            key={i}
            style={[styles.progressBar, i < step && styles.progressBarOn]}
          />
        ))}
      </View>
    </>
  );
};

/* --------------------------------- Screen -------------------------------- */
/**
 * Lets a field tell the screen "I was just tapped": the screen then scrolls it
 * above the keyboard. (Used by TextField, so no screen has to do anything.)
 */
const KeyboardScrollContext = createContext<(() => void) | null>(null);

interface KycScreenProps {
  step: number;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  onBack?: () => void;
  /** Small title in the header, e.g. "Landlord verification" */
  heading?: string;
  /** Where Back goes when there is nothing to go back to */
  backFallback?: Href;
  /** Shows "Need help? Contact support" under the footer buttons */
  showSupport?: boolean;
  /** Replaces the empty space on the right of the header (e.g. a close button) */
  headerRight?: ReactNode;
  /** Keeps the back button, title and step bars fixed at the top while the form scrolls */
  fixedHeader?: boolean;
}

export const KycScreen = ({
  step,
  title,
  subtitle,
  children,
  footer,
  onBack,
  heading,
  backFallback,
  showSupport,
  headerRight,
  fixedHeader,
}: KycScreenProps) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();

  /* ---- keep the keyboard from covering the fields ---- */
  const areaRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const listBoxRef = useRef<View>(null); // the box around the ScrollView (used to measure it)
  const scrollY = useRef(0);
  // how much of the bottom of the screen the keyboard is covering
  const [keyboardCover, setKeyboardCover] = useState(0);

  // Scroll the field that is being typed in so it sits above the keyboard
  const ensureFieldVisible = useCallback(() => {
    setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput?.();
      const list = scrollRef.current;
      const box = listBoxRef.current;
      if (!input || !list || !box) return;
      box.measureInWindow((_x, listTop, _w, listHeight) => {
        input.measureInWindow((_ix, inputTop, _iw, inputHeight) => {
          const bottomLimit = listTop + listHeight - 28; // stay clear of the footer fade
          const topLimit = listTop + 8;
          let move = 0;
          if (inputTop + inputHeight > bottomLimit)
            move = inputTop + inputHeight - bottomLimit;
          else if (inputTop < topLimit) move = inputTop - topLimit;
          if (move !== 0) {
            list.scrollTo({
              y: Math.max(0, scrollY.current + move),
              animated: true,
            });
          }
        });
      });
    }, 160); // wait for the screen to finish resizing
  }, []);

  useEffect(() => {
    const ios = Platform.OS === "ios";
    const onChange = (e: {
      endCoordinates: { screenY: number; height: number };
      duration?: number;
    }) => {
      // Measure how far the keyboard really reaches into this screen. If the phone
      // already shrank the window for the keyboard, this is 0 and nothing doubles up.
      areaRef.current?.measureInWindow((_x, y, _w, h) => {
        const cover = Math.max(0, Math.round(y + h - e.endCoordinates.screenY));
        if (ios) {
          LayoutAnimation.configureNext(
            LayoutAnimation.create(
              e.duration && e.duration > 0 ? e.duration : 250,
              "keyboard",
              "opacity",
            ),
          );
        }
        setKeyboardCover(cover);
        if (cover > 0) ensureFieldVisible();
      });
    };
    const onHide = () => {
      if (ios)
        LayoutAnimation.configureNext(
          LayoutAnimation.create(220, "keyboard", "opacity"),
        );
      setKeyboardCover(0);
    };
    const subs = ios
      ? [
          Keyboard.addListener("keyboardWillChangeFrame", onChange),
          Keyboard.addListener("keyboardWillHide", onHide),
        ]
      : [
          Keyboard.addListener("keyboardDidShow", onChange),
          Keyboard.addListener("keyboardDidHide", onHide),
        ];
    return () => subs.forEach((sub) => sub.remove());
  }, [ensureFieldVisible]);

  const keyboardOpen = keyboardCover > 0;

  return (
    <KeyboardScrollContext.Provider value={ensureFieldVisible}>
      <View style={styles.screen}>
        <StatusBar style={t.statusBar} />
        <KycBackground />
        <View style={{ flex: 1, paddingTop: insets.top }}>
          <View ref={areaRef} collapsable={false} style={{ flex: 1 }}>
            <View style={{ flex: 1, paddingBottom: keyboardCover }}>
              {fixedHeader && (
                <View style={styles.fixedHeader}>
                  <KycHeader
                    step={step}
                    onBack={onBack}
                    heading={heading}
                    backFallback={backFallback}
                    headerRight={headerRight}
                  />
                </View>
              )}
              <View ref={listBoxRef} collapsable={false} style={{ flex: 1 }}>
                <ScrollView
                  ref={scrollRef}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode={
                    Platform.OS === "ios" ? "interactive" : "on-drag"
                  }
                  scrollEventThrottle={16}
                  onScroll={(e) => {
                    scrollY.current = e.nativeEvent.contentOffset.y;
                  }}
                  contentContainerStyle={styles.scrollContent}
                >
                  {!fixedHeader && (
                    <KycHeader
                      step={step}
                      onBack={onBack}
                      heading={heading}
                      backFallback={backFallback}
                      headerRight={headerRight}
                    />
                  )}

                  <Text style={styles.eyebrow}>
                    STEP {step} OF {TOTAL_STEPS}
                  </Text>
                  <Text style={styles.title}>{title}</Text>
                  <Text style={styles.subtitle}>{subtitle}</Text>

                  <View style={{ marginTop: 28 }}>{children}</View>
                </ScrollView>
              </View>

              {/* fade so content melts into the footer instead of being cut off */}
              <LinearGradient
                colors={[t.bgA(0), t.bgBottom]}
                style={styles.footerFade}
                pointerEvents="none"
              />
              <View
                style={[
                  styles.footer,
                  // the keyboard already covers the bottom bar area, so keep it slim while typing
                  {
                    paddingBottom: keyboardOpen
                      ? 12
                      : Math.max(insets.bottom, 12) + 10,
                  },
                ]}
              >
                {footer}
                {showSupport && SUPPORT_EMAIL ? (
                  <Text style={styles.support}>
                    Need help?{" "}
                    <Text
                      style={styles.supportLink}
                      onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
                    >
                      Contact support
                    </Text>
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </View>
      </View>
    </KeyboardScrollContext.Provider>
  );
};

/* --------------------------------- Footer -------------------------------- */
export const KycFooter = ({
  onBack,
  onNext,
  nextLabel,
  disabled,
  loading,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel: string;
  disabled?: boolean;
  loading?: boolean;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.footerRow}>
      {onBack && (
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.backBtnText}>Back</Text>
        </Pressable>
      )}
      <Pressable
        onPress={onNext}
        disabled={disabled || loading}
        style={({ pressed }) => [
          styles.nextBtn,
          { flex: onBack ? 2 : 1 },
          disabled ? styles.nextBtnOff : styles.nextBtnOn,
          pressed && !disabled && { opacity: 0.9 },
        ]}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Text style={[styles.nextBtnText, disabled && { opacity: 0.45 }]}>
              {nextLabel}
            </Text>
            <Feather
              name="chevron-right"
              size={18}
              color="#FFFFFF"
              style={disabled ? { opacity: 0.45 } : undefined}
            />
          </>
        )}
      </Pressable>
    </View>
  );
};

/* --------------------------------- Fields -------------------------------- */
export const FieldLabel = ({
  label,
  required,
  right,
}: {
  label: string;
  required?: boolean;
  right?: string;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.labelRow}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.star}> *</Text> : null}
      </Text>
      {right ? <Text style={styles.labelRight}>{right}</Text> : null}
    </View>
  );
};

interface TextFieldProps extends TextInputProps {
  label: string;
  required?: boolean;
  locked?: boolean;
  error?: string;
}

export const TextField = ({
  label,
  required,
  locked,
  error,
  style,
  ...rest
}: TextFieldProps) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  const scrollIntoView = useContext(KeyboardScrollContext);
  return (
    <View style={styles.fieldWrap}>
      <FieldLabel label={label} required={required} />
      <View
        style={[
          styles.inputBox,
          focused && styles.inputFocused,
          locked && styles.inputLocked,
          !!error && styles.inputError,
        ]}
      >
        <TextInput
          {...rest}
          editable={!locked && rest.editable !== false}
          onFocus={(e) => {
            setFocused(true);
            scrollIntoView?.(); // move this field above the keyboard
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          placeholderTextColor={t.placeholder}
          style={[styles.input, style]}
        />
        {locked && <Feather name="lock" size={16} color={t.w(0.45)} />}
      </View>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
};

/** Dropdown that opens a bottom sheet with the choices */
export const SelectField = ({
  label,
  required,
  value,
  placeholder,
  options,
  onSelect,
}: {
  label: string;
  required?: boolean;
  value: string;
  placeholder: string;
  options: string[];
  onSelect: (v: string) => void;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.fieldWrap}>
      <FieldLabel label={label} required={required} />
      <Pressable
        style={[styles.inputBox, open && styles.inputFocused]}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.input,
            !value && { color: t.placeholder },
            styles.selectText,
          ]}
        >
          {value || placeholder}
        </Text>
        <Feather name="chevron-down" size={20} color={t.text} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{label}</Text>
          <ScrollView style={{ maxHeight: 380 }} bounces={false}>
            {options.map((opt) => {
              const selected = opt === value;
              return (
                <Pressable
                  key={opt}
                  style={[styles.option, selected && styles.optionOn]}
                  onPress={() => {
                    onSelect(opt);
                    setOpen(false);
                  }}
                >
                  <Text
                    style={[styles.optionText, selected && styles.optionTextOn]}
                  >
                    {opt}
                  </Text>
                  {selected && (
                    <Feather name="check" size={18} color={ORANGE} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

export const Chip = ({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      {selected && <Feather name="check" size={14} color={ORANGE} />}
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>
        {label}
      </Text>
    </Pressable>
  );
};

/* --------------------------------- Styles -------------------------------- */
const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },

    scrollContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 36 },
    fixedHeader: { paddingHorizontal: 20, paddingTop: 10 },

    header: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
    backCircle: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: t.w(0.1),
      alignItems: "center",
      justifyContent: "center",
    },
    backCircleSpacer: { width: 46 },
    headerCenter: { flex: 1, alignItems: "center" },
    headerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    headerSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.w(0.62),
    },

    progressRow: { flexDirection: "row", gap: 8, marginBottom: 30 },
    progressBar: {
      flex: 1,
      height: 3,
      borderRadius: 2,
      backgroundColor: t.w(0.16),
    },
    progressBarOn: { backgroundColor: ORANGE },

    eyebrow: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      letterSpacing: 1.6,
      color: t.accentText,
    },
    title: {
      marginTop: 14,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 32,
      lineHeight: 40,
      letterSpacing: -0.6,
      color: t.text,
    },
    subtitle: {
      marginTop: 12,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 15,
      lineHeight: 23,
      color: t.w(0.62),
    },

    footerFade: { height: 26, marginTop: -26 },
    footer: {
      backgroundColor: t.bgBottom,
      borderTopWidth: 1,
      borderTopColor: t.w(0.08),
      paddingHorizontal: 20,
      paddingTop: 14,
    },
    footerRow: { flexDirection: "row", gap: 12 },
    support: {
      marginTop: 12,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.w(0.62),
    },
    supportLink: { fontFamily: "PlusJakartaSans-Bold", color: t.accentText },
    backBtn: {
      flex: 1,
      height: 58,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.w(0.22),
      backgroundColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
    },
    backBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    nextBtn: {
      height: 58,
      borderRadius: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    nextBtnOn: {
      backgroundColor: ORANGE,
      shadowColor: ORANGE,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 14,
      elevation: 6,
    },
    nextBtnOff: { backgroundColor: t.w(0.14) },
    nextBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: "#FFFFFF",
    },

    fieldWrap: { marginBottom: 22 },
    labelRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    },
    label: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    labelRight: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.w(0.62),
    },
    star: { color: t.accentText },
    inputBox: {
      minHeight: 56,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.w(0.14),
      backgroundColor: t.card,
      paddingHorizontal: 18,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    inputFocused: { borderColor: ORANGE },
    inputLocked: { backgroundColor: t.w(0.03) },
    inputError: { borderColor: t.red },
    input: {
      flex: 1,
      paddingVertical: 14,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 15,
      color: t.text,
    },
    selectText: { paddingVertical: 0 },
    errorText: {
      marginTop: 6,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.red,
    },

    backdrop: { flex: 1, backgroundColor: t.scrim },
    sheet: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: t.sheet,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    sheetHandle: {
      alignSelf: "center",
      width: 44,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.w(0.22),
      marginBottom: 14,
    },
    sheetTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
      marginBottom: 8,
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 16,
      paddingHorizontal: 14,
      borderRadius: 14,
    },
    optionOn: { backgroundColor: t.w(0.08) },
    optionText: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 15,
      color: t.text,
    },
    optionTextOn: { fontFamily: "PlusJakartaSans-Bold" },

    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.w(0.14),
      backgroundColor: t.card,
    },
    chipOn: { backgroundColor: "rgba(255,133,0,0.16)", borderColor: ORANGE },
    chipText: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12,
      color: t.w(0.75),
    },
    chipTextOn: { color: t.text, fontFamily: "PlusJakartaSans-SemiBold" },
  });

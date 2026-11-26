import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import {
  ChatMessage,
  MessageStatus,
  useChats,
} from "../context/chatcontext";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

// DEV ONLY: fakes a reply, typing indicator and read ticks so you can test the
// UI without a backend. Set to false once real messages come from a server.
const SIMULATE_REPLIES = false;

const SAMPLE_REPLIES = [
  "Okay, noted 👍",
  "Thanks for reaching out!",
  "Sure, that works for me.",
  "Can we talk about the details?",
  "I’ll get back to you shortly.",
];

// The pop-up fades out first, then the phone's camera or photo picker opens.
// (Opening them while the pop-up is still closing can fail on iPhones.)
const afterDialogCloses = (fn: () => void) => setTimeout(fn, 300);

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

const formatTime = (timestamp: number) => {
  const d = new Date(timestamp);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const dayLabel = (timestamp: number) => {
  const d = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

// ticks sit on the orange "sent" bubble, so they stay light in both themes
const tickColor = (status?: MessageStatus) => {
  if (status === "read") return "#5CC8FF";
  if (status === "delivered") return "rgba(255,255,255,0.85)";
  return "rgba(255,255,255,0.55)";
};

type ListItem =
  | { kind: "day"; key: string; label: string }
  | { kind: "message"; key: string; message: ChatMessage };

const MapPreview = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
  <View style={styles.mapWrapper}>
    <Svg width="100%" height={90} viewBox="0 0 260 90">
      <Path
        d="M10 70 Q 70 20, 130 45 T 250 20"
        stroke={t.w(0.35)}
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <Circle cx="140" cy="40" r="5" fill={ORANGE} />
    </Svg>
    <View style={styles.mapPin}>
      <Feather name="map-pin" size={18} color={ORANGE} />
    </View>
  </View>
)
};

/* ------------------------------- Screen ------------------------------- */
const ChatThread = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { show: showDialog, dialog } = useAppDialog();
  const { id, name, context } = useLocalSearchParams<{
    id?: string;
    name?: string;
    context?: string;
  }>();
  const conversationId = id ?? "general";

  const {
    openConversation,
    getConversation,
    sendMessage,
    receiveMessage,
    updateMyMessagesStatus,
  } = useChats();

  const conversation = getConversation(conversationId);
  const contactName = conversation?.name ?? name ?? "Conversation";
  const contextText = conversation?.context ?? context;
  const messages = conversation?.messages;

  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Create / update the conversation when the screen opens
  useEffect(() => {
    openConversation(conversationId, { name, context });
  }, [conversationId, name, context, openConversation]);

  // Clear any pending simulated timers when leaving the screen
  useEffect(() => {
    return () => {
      timers.current.forEach(clearTimeout);
    };
  }, []);

  const items = useMemo(() => {
    const result: ListItem[] = [];
    let lastDay = "";
    (messages ?? []).forEach((message) => {
      const dayKey = new Date(message.createdAt).toDateString();
      if (dayKey !== lastDay) {
        result.push({
          kind: "day",
          key: `day-${dayKey}`,
          label: dayLabel(message.createdAt),
        });
        lastDay = dayKey;
      }
      result.push({ kind: "message", key: message.id, message });
    });
    return result;
  }, [messages]);

  const scrollToBottom = () => {
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  const scheduleSimulatedReply = () => {
    if (!SIMULATE_REPLIES) return;
    const later = (fn: () => void, ms: number) => {
      timers.current.push(setTimeout(fn, ms));
    };
    later(() => updateMyMessagesStatus(conversationId, "delivered"), 600);
    later(() => setTyping(true), 1400);
    later(() => {
      setTyping(false);
      updateMyMessagesStatus(conversationId, "read");
      receiveMessage(conversationId, {
        type: "text",
        text: SAMPLE_REPLIES[Math.floor(Math.random() * SAMPLE_REPLIES.length)],
      });
    }, 3200);
  };

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;
    sendMessage(conversationId, { type: "text", text });
    setDraft("");
    scheduleSimulatedReply();
  };

  const pickImage = async (source: "library" | "camera") => {
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      showDialog({
        variant: "warning",
        title: "Permission needed",
        message:
          source === "camera"
            ? "Allow camera access in your settings to take photos."
            : "Allow photo access in your settings to send photos.",
        primaryLabel: "OK",
      });
      return;
    }

    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsMultipleSelection: true,
            selectionLimit: 4,
            quality: 0.7,
          });

    if (result.canceled) return;

    result.assets.forEach((asset) => {
      sendMessage(conversationId, { type: "image", uri: asset.uri });
    });
    scheduleSimulatedReply();
  };

  // "Photo library" is the main button, "Take photo" the second one,
  // and the X (or tapping outside) cancels.
  const handleAttach = () => {
    showDialog({
      variant: "info",
      title: "Send a photo",
      primaryLabel: "Photo library",
      // not returned on purpose, so the pop-up closes right away
      onPrimary: () => {
        afterDialogCloses(() => pickImage("library"));
      },
      secondaryLabel: "Take photo",
      onSecondary: () => afterDialogCloses(() => pickImage("camera")),
      showClose: true,
    });
  };

  const canSend = draft.trim().length > 0;

  const renderMessage = (message: ChatMessage) => {
    const rowStyle = [
      styles.messageRow,
      message.fromMe ? styles.messageRowMe : styles.messageRowThem,
    ];

    if (message.type === "location") {
      return (
        <View key={message.id} style={rowStyle}>
          <View style={styles.locationBubble}>
            <MapPreview />
            <View style={styles.locationAddressRow}>
              <Feather name="map-pin" size={13} color={t.red} />
              <Text style={styles.locationAddressText}>{message.address}</Text>
            </View>
            <Text style={styles.bubbleTimeThem}>
              {formatTime(message.createdAt)}
            </Text>
          </View>
        </View>
      );
    }

    const footer = (
      <View style={styles.bubbleFooter}>
        <Text
          style={message.fromMe ? styles.bubbleTimeMe : styles.bubbleTimeThem}
        >
          {formatTime(message.createdAt)}
        </Text>
        {message.fromMe && (
          <Feather
            name="check"
            size={12}
            color={tickColor(message.status)}
            style={styles.readIcon}
          />
        )}
      </View>
    );

    if (message.type === "image") {
      return (
        <View key={message.id} style={rowStyle}>
          <View
            style={[
              styles.imageBubble,
              message.fromMe ? styles.bubbleMe : styles.bubbleThem,
            ]}
          >
            <Image source={{ uri: message.uri }} style={styles.chatImage} />
            <View style={styles.imageFooter}>{footer}</View>
          </View>
        </View>
      );
    }

    return (
      <View key={message.id} style={rowStyle}>
        <View
          style={[
            styles.bubble,
            message.fromMe ? styles.bubbleMe : styles.bubbleThem,
          ]}
        >
          <Text style={[styles.bubbleText, message.fromMe && styles.bubbleTextMe]}>{message.text}</Text>
          {footer}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>

          <View style={styles.headerInfo}>
            <Text style={styles.headerName} numberOfLines={1}>
              {contactName}
            </Text>
            {typing && <Text style={styles.headerStatus}>typing…</Text>}
          </View>
        </View>

        {/* Context card */}
        {!!contextText && (
          <View style={styles.contextCard}>
            <View style={styles.contextAvatar}>
              <Text style={styles.contextAvatarText}>
                {getInitials(contactName)}
              </Text>
            </View>
            <View style={styles.contextContent}>
              <View style={styles.contextTitleRow}>
                <Text style={styles.contextTitle} numberOfLines={1}>
                  {contextText}
                </Text>
                <Feather name="check-circle" size={13} color={t.blue} />
              </View>
              <Text style={styles.contextSubtitle}>
                This chat is protected by Ridify.
              </Text>
            </View>
          </View>
        )}

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={90}
        >
          {/* Message list */}
          <ScrollView
            ref={scrollRef}
            style={styles.messagesScroll}
            contentContainerStyle={styles.messagesContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={scrollToBottom}
          >
            {items.length === 0 && !typing && (
              <Text style={styles.emptyText}>
                No messages yet. Say hello to {contactName} 👋
              </Text>
            )}

            {items.map((item) =>
              item.kind === "day" ? (
                <Text key={item.key} style={styles.dayDivider}>
                  {item.label}
                </Text>
              ) : (
                renderMessage(item.message)
              ),
            )}

            {/* Typing indicator */}
            {typing && (
              <View style={[styles.messageRow, styles.messageRowThem]}>
                <View style={styles.typingBubble}>
                  <View style={styles.typingDot} />
                  <View style={styles.typingDot} />
                  <View style={styles.typingDot} />
                </View>
              </View>
            )}
          </ScrollView>

          {/* Input bar */}
          <View style={styles.inputBar}>
            <Pressable
              style={styles.attachButton}
              hitSlop={8}
              onPress={handleAttach}
            >
              <Feather name="paperclip" size={20} color={t.muted} />
            </Pressable>

            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="Type a message"
                placeholderTextColor={t.placeholder}
                selectionColor={ORANGE}
                value={draft}
                onChangeText={setDraft}
                multiline
              />
              <Pressable hitSlop={8} onPress={() => pickImage("library")}>
                <Feather name="image" size={20} color={t.muted} />
              </Pressable>
            </View>

            <Pressable
              style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
              onPress={handleSend}
              disabled={!canSend}
            >
              <Feather name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {dialog}
    </View>
  );
};

export default ChatThread;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  headerInfo: { flex: 1 },
  headerName: {
    fontSize: 17,
    fontFamily: "PlusJakartaSans-Bold",
    color: t.text,
  },
  headerStatus: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.green,
  },

  contextCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 16,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  contextAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,133,0,0.2)",
    borderWidth: 1,
    borderColor: "rgba(255,133,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  contextAvatarText: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Bold",
    color: t.accentText,
  },
  contextContent: { flex: 1 },
  contextTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  contextTitle: {
    flexShrink: 1,
    fontSize: 13,
    fontFamily: "PlusJakartaSans-Bold",
    color: t.text,
  },
  contextSubtitle: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.muted,
  },

  messagesScroll: { flex: 1 },
  messagesContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 12,
  },
  emptyText: {
    alignSelf: "center",
    marginTop: 40,
    fontSize: 13,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.muted,
    textAlign: "center",
  },
  dayDivider: {
    alignSelf: "center",
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Medium",
    color: t.w(0.45),
    marginBottom: 4,
  },
  messageRow: { flexDirection: "row" },
  messageRowMe: { justifyContent: "flex-end" },
  messageRowThem: { justifyContent: "flex-start" },

  bubble: {
    maxWidth: "78%",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleThem: {
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    borderBottomLeftRadius: 4,
  },
  bubbleMe: {
    backgroundColor: ORANGE,
    borderBottomRightRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.text,
    lineHeight: 20,
  },
  bubbleTextMe: { color: "#FFFFFF" },
  bubbleFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    marginTop: 4,
  },
  bubbleTimeThem: {
    fontSize: 10,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.w(0.5),
  },
  bubbleTimeMe: {
    fontSize: 10,
    fontFamily: "PlusJakartaSans-Regular",
    color: "#FFFFFF",
  },
  readIcon: { marginLeft: -2 },

  imageBubble: {
    maxWidth: "78%",
    borderRadius: 18,
    padding: 4,
    overflow: "hidden",
  },
  chatImage: {
    width: 220,
    height: 220,
    borderRadius: 14,
    backgroundColor: t.w(0.08),
  },
  imageFooter: { paddingHorizontal: 8, paddingBottom: 4 },

  locationBubble: {
    maxWidth: "78%",
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    padding: 10,
    gap: 8,
  },
  mapWrapper: {
    position: "relative",
    height: 90,
    borderRadius: 12,
    backgroundColor: t.w(0.06),
    overflow: "hidden",
    justifyContent: "center",
  },
  mapPin: { position: "absolute", left: 122, top: 24 },
  locationAddressRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  locationAddressText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-SemiBold",
    color: t.text,
  },

  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: t.w(0.55),
  },

  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: t.bgA(0.85),
    borderTopWidth: 1,
    borderTopColor: t.w(0.08),
  },
  attachButton: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 100,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.text,
    padding: 0,
    maxHeight: 80,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ORANGE,
    justifyContent: "center",
    alignItems: "center",
  },
  sendButtonDisabled: { opacity: 0.45 },
});
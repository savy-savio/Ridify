import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { ChatAvatar } from "../../components/chats/chat-avatar";
import { useAppDialog } from "../../components/ui/app-dialog";
import { ApiMessage, UNKNOWN_CHAT_NAME, otherPersonOf } from "../../lib/api/chat";
import { getErrorMessage } from "../../lib/api/client";
import {
  useConversation,
  useConversations,
  useMessages,
  useSendMessage
} from "../../lib/api/queries/chat";


import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { userIdFromToken } from "../../lib/token-user-id";
import { useAuthStore } from "../../store/auth-store";
import { useChatInbox } from "../../store/chat-inbox-store";
import { useChatSeen } from "../../store/chat-seen-store";
import { useUserStore } from "../../store/user-store";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

const toTime = (iso: string) => {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : Date.now();
};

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

type ListItem =
  | { kind: "day"; key: string; label: string }
  | { kind: "message"; key: string; message: ApiMessage; createdAt: number };

/**
 * This screen is opened with:
 *   id              the OTHER person's user id (the receiver)       - required
 *   name, context   shown in the header / context card              - optional
 *   conversationId  when you already have it (e.g. from a push
 *                   notification) the "find or create" call is skipped - optional
 */
const ChatThread = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { show: showDialog, dialog } = useAppDialog();
  const isFocused = useIsFocused();

  const {
    id,
    name,
    image: imageParam,
    context,
    conversationId: knownConversationId,
  } = useLocalSearchParams<{
    id?: string;
    name?: string;
    image?: string;
    context?: string;
    conversationId?: string;
  }>();

  const token = useAuthStore((s) => s.token);
  const myId = useUserStore((s) => s.profile?.id) || userIdFromToken(token);

  const receiverId = id ?? "";
  // when the name was not passed in (or is only a placeholder), look it up on the dashboard
  const PLACEHOLDERS = [
    "",
    "Landlord",
    "Rental owner",
    "Conversation",
    UNKNOWN_CHAT_NAME,
  ];
  const nameKnown = !!name && !PLACEHOLDERS.includes(name);
  const dashboard = useUserDashboard(!nameKnown && !!receiverId);
  // the name the server sent in GET /api/v1/chat/conversations, if it sends one
  const serverConversations = useConversations();
  const serverPerson = (serverConversations.data ?? [])
    .map((c) => ({ ...otherPersonOf(c, myId), convId: c.id }))
    .find(
      (p) =>
        p.id === receiverId ||
        p.convId === receiverId ||
        (!!knownConversationId && p.convId === knownConversationId),
    );
  const serverName = serverPerson?.name;
  // their profile picture: from the server list, else the one this screen was opened with
  const contactImage = serverPerson?.image || imageParam || "";
  const contactName: string = nameKnown
    ? (name as string)
    : serverName ||
      dashboard.data?.names?.[receiverId] ||
      (name && !PLACEHOLDERS.includes(name) ? name : "") ||
      UNKNOWN_CHAT_NAME;

  // 1) find or create the conversation with this person
  const conversationQuery = useConversation(
    knownConversationId ? undefined : receiverId,
  );
  const conversationId = knownConversationId || conversationQuery.data?.id;

  // 2) load its messages (refreshes every few seconds while this screen is in front)
  const messagesQuery = useMessages(conversationId, isFocused);
  const sendMutation = useSendMessage(conversationId, myId);

  const [draft, setDraft] = useState("");
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const scrollRef = useRef<ScrollView>(null);

  const openingChat = !knownConversationId && conversationQuery.isLoading;
  const openingFailed = !knownConversationId && conversationQuery.isError;
  const loadingMessages = !!conversationId && messagesQuery.isLoading;
  const messagesFailed = messagesQuery.isError && !messagesQuery.data;

  const messages = messagesQuery.data;

  const items = useMemo(() => {
    const result: ListItem[] = [];
    let lastDay = "";
    (messages ?? []).forEach((message) => {
      const createdAt = toTime(message.createdAt);
      const dayKey = new Date(createdAt).toDateString();
      if (dayKey !== lastDay) {
        result.push({
          kind: "day",
          key: `day-${dayKey}`,
          label: dayLabel(createdAt),
        });
        lastDay = dayKey;
      }
      result.push({ kind: "message", key: message.id, message, createdAt });
    });
    return result;
  }, [messages]);

  // remember this chat so it shows in the Messages tab (the server has no list endpoint)
  const saveToInbox = useChatInbox((s) => s.upsert);
  useEffect(() => {
    const last = messages?.[messages.length - 1];
    if (!myId || !conversationId || !last) return;
    saveToInbox(myId, {
      conversationId,
      receiverId: knownConversationId ? "" : receiverId,
      name: nameKnown
        ? (name as string)
        : contactName === UNKNOWN_CHAT_NAME
          ? ""
          : contactName,
      image: contactImage,
      context: context || "",
      lastMessage: last.text,
      lastAt: toTime(last.createdAt),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    messages,
    myId,
    conversationId,
    knownConversationId,
    receiverId,
    name,
    contactImage,
    context,
    saveToInbox,
  ]);

  // while this chat is on screen, everything in it counts as read (clears the Chats tab badge)
  const markSeen = useChatSeen((s) => s.markSeen);
  useEffect(() => {
    if (!isFocused || !myId || !conversationId || !messages?.length) return;
    const last = messages[messages.length - 1];
    if (!last.pending) markSeen(myId, conversationId, toTime(last.createdAt));
  }, [isFocused, myId, conversationId, messages, markSeen]);

  const scrollToBottom = () => {
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  const canSend = draft.trim().length > 0 && !!conversationId;

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !conversationId) return;
    setDraft("");
    try {
      await sendMutation.mutateAsync(text);
    } catch (e) {
      // put the words back so nothing is lost, then say what went wrong
      setDraft((current) => current || text);
      showDialog({
        variant: "error",
        title: "Message not sent",
        message: getErrorMessage(e),
        primaryLabel: "OK",
      });
    }
  };

  const renderMessage = (item: Extract<ListItem, { kind: "message" }>) => {
    const { message, createdAt } = item;
    const fromMe = !!myId && message.senderId === myId;

    return (
      <View
        key={item.key}
        style={[
          styles.messageRow,
          fromMe ? styles.messageRowMe : styles.messageRowThem,
        ]}
      >
        {!fromMe && (
          <View style={styles.bubbleAvatar}>
            <ChatAvatar name={contactName} image={contactImage} size={28} />
          </View>
        )}
        <View
          style={[styles.bubble, fromMe ? styles.bubbleMe : styles.bubbleThem]}
        >
          <Text style={[styles.bubbleText, fromMe && styles.bubbleTextMe]}>
            {message.text}
          </Text>
          <View style={styles.bubbleFooter}>
            <Text style={fromMe ? styles.bubbleTimeMe : styles.bubbleTimeThem}>
              {formatTime(createdAt)}
            </Text>
            {fromMe && (
              <Feather
                name={message.pending ? "clock" : "check"}
                size={12}
                color="rgba(255,255,255,0.85)"
                style={styles.readIcon}
              />
            )}
          </View>
        </View>
      </View>
    );
  };

  const renderBody = () => {
    if (openingChat || loadingMessages) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator color={ORANGE} />
        </View>
      );
    }

    if (openingFailed || messagesFailed) {
      const error = openingFailed
        ? conversationQuery.error
        : messagesQuery.error;
      const retry = () =>
        openingFailed ? conversationQuery.refetch() : messagesQuery.refetch();
      return (
        <View style={styles.centerState}>
          <Feather name="alert-circle" size={26} color={ORANGE} />
          <Text style={styles.centerText}>
            {getErrorMessage(error, "We could not load this chat.")}
          </Text>
          <Pressable style={styles.retryButton} onPress={retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <ScrollView
        ref={scrollRef}
        style={styles.messagesScroll}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={scrollToBottom}
      >
        {items.length === 0 && (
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
            renderMessage(item)
          ),
        )}
      </ScrollView>
    );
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
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>

          <ChatAvatar name={contactName} image={contactImage} size={40} />

          <View style={styles.headerInfo}>
            <Text style={styles.headerName} numberOfLines={1}>
              {contactName}
            </Text>
          </View>
        </View>

        {/* Context card */}
        {!!context && (
          <View style={styles.contextCard}>
            <ChatAvatar name={contactName} image={contactImage} size={40} />
            <View style={styles.contextContent}>
              <View style={styles.contextTitleRow}>
                <Text style={styles.contextTitle} numberOfLines={1}>
                  {context}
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
          behavior="padding"
          keyboardVerticalOffset={0}
        >
          {renderBody()}

          {/* Input bar */}
          <View
            style={[
              styles.inputBar,
              {
                paddingBottom: keyboardOpen ? 12 : Math.max(insets.bottom, 12),
              },
            ]}
          >
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="Type a message"
                placeholderTextColor={t.placeholder}
                selectionColor={ORANGE}
                value={draft}
                onChangeText={setDraft}
                editable={!!conversationId}
                multiline
              />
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

    centerState: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      paddingHorizontal: 32,
    },
    centerText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      textAlign: "center",
    },
    retryButton: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 20,
      backgroundColor: ORANGE,
    },
    retryText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Bold",
      color: "#FFFFFF",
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
    messageRow: { flexDirection: "row", alignItems: "flex-end" },
    bubbleAvatar: { marginRight: 8, marginBottom: 2 },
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

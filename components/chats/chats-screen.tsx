import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { UNKNOWN_CHAT_NAME } from "../../lib/api/chat";
import { userIdFromToken } from "../../lib/token-user-id";
import { useChatUnread } from "../../lib/use-chat-unread";
import { useAuthStore } from "../../store/auth-store";
import { useChatInbox } from "../../store/chat-inbox-store";
import { useUserStore } from "../../store/user-store";
import { AUTH, AuthBackground } from "../auth/auth-ui";
import { Skeleton, SkeletonGroup } from "../ui/skeleton";
import { ChatAvatar } from "./chat-avatar";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

interface ActiveContact {
  id: string;
  name: string;
  avatar: string;
  online: boolean;
}

const ACTIVE_NOW: ActiveContact[] = [];

interface Conversation {
  id: string;
  /** the id the chat screen is opened with */
  openId: string;
  conversationId: string;
  name: string;
  image?: string;
  verified: boolean;
  context: string;
  lastMessage: string;
  timestamp: string;
  unreadCount?: number;
  isLocation?: boolean;
}

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

const formatStamp = (ms: number) => {
  const d = new Date(ms);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

/* ------------------------------ Skeleton ------------------------------ */
const ConversationListSkeleton = () => {
  const { theme: t } = useTheme();
  return (
    <SkeletonGroup label="Loading messages" style={{ gap: 12 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            gap: 12,
            padding: 14,
            borderRadius: 22,
            backgroundColor: t.card,
            borderWidth: 1,
            borderColor: t.cardBorder,
          }}
        >
          <Skeleton width={48} height={48} radius={24} />
          <View style={{ flex: 1, gap: 8, justifyContent: "center" }}>
            <Skeleton width="45%" height={14} />
            <Skeleton width="30%" height={10} />
            <Skeleton width="75%" height={12} />
          </View>
          <Skeleton width={34} height={10} />
        </View>
      ))}
    </SkeletonGroup>
  );
};

/* ------------------------------- Screen ------------------------------- */
const Messages = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [query, setQuery] = useState("");

  const token = useAuthStore((s) => s.token);
  const myId = useUserStore((s) => s.profile?.id) || userIdFromToken(token);
  const saved = useChatInbox((s) => s.byUser[myId]);
  const { counts: unreadCounts, loading, refresh } = useChatUnread(); // unread messages per chat
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  // every chat this user has messaged in, newest first
  const CONVERSATIONS: Conversation[] = useMemo(
    () =>
      Object.values(saved ?? {})
        // chats that were opened but never had a message are not shown
        .filter((c) => !!c.lastMessage)
        .sort((a, b) => b.lastAt - a.lastAt)
        .map((c) => ({
          id: c.conversationId,
          openId: c.receiverId || c.conversationId,
          conversationId: c.conversationId,
          name:
            c.name && c.name !== "Conversation" ? c.name : UNKNOWN_CHAT_NAME,
          image: c.image,
          verified: false,
          context: c.context,
          lastMessage: c.lastMessage,
          timestamp: formatStamp(c.lastAt),
          unreadCount: unreadCounts[c.conversationId] ?? 0,
        })),
    [saved, unreadCounts],
  );

  const filteredConversations = CONVERSATIONS.filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase()),
  );

  const openChat = (c: Conversation) =>
    router.push({
      pathname: "/chats/[id]",
      params: {
        id: c.openId,
        name: c.name,
        image: c.image ?? "",
        context: c.context,
        conversationId: c.conversationId,
      },
    } as any);

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ORANGE}
            />
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Messages</Text>
            <Text style={styles.subtitle}>
              Talk to verified agents &amp; landlords.
            </Text>
          </View>

          {/* Search */}
          <View style={styles.searchInputWrapper}>
            <Feather name="search" size={18} color={t.muted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search chats"
              placeholderTextColor={t.placeholder}
              selectionColor={ORANGE}
              value={query}
              onChangeText={setQuery}
            />
          </View>

          {/* Active now */}
          {query.length === 0 && ACTIVE_NOW.length > 0 && (
            <View style={styles.activeSection}>
              <Text style={styles.activeLabel}>ACTIVE NOW</Text>
              <View style={styles.activeRow}>
                {ACTIVE_NOW.map((contact) => (
                  <Pressable
                    key={contact.id}
                    style={styles.activeContact}
                    onPress={() => router.push(`/chats/${contact.id}`)}
                  >
                    <View style={styles.activeAvatarWrapper}>
                      <Image
                        source={{ uri: contact.avatar }}
                        style={styles.activeAvatar}
                      />
                      {contact.online && <View style={styles.onlineDot} />}
                    </View>
                    <Text style={styles.activeName}>{contact.name}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Conversation list */}
          <View style={styles.conversationList}>
            {filteredConversations.map((conversation) => (
              <Pressable
                key={conversation.id}
                style={({ pressed }) => [
                  styles.conversationRow,
                  pressed && { opacity: 0.85 },
                ]}
                onPress={() => openChat(conversation)}
              >
                <View style={styles.avatarWrapper}>
                  <ChatAvatar
                    name={conversation.name}
                    image={conversation.image}
                    size={48}
                  />
                </View>

                <View style={styles.conversationContent}>
                  <View style={styles.nameRow}>
                    <Text style={styles.conversationName} numberOfLines={1}>
                      {conversation.name}
                    </Text>
                    {conversation.verified && (
                      <Feather name="check-circle" size={13} color={t.blue} />
                    )}
                  </View>
                  <Text style={styles.contextText} numberOfLines={1}>
                    {conversation.context}
                  </Text>
                  <View style={styles.lastMessageRow}>
                    {conversation.isLocation && (
                      <Feather
                        name="map-pin"
                        size={12}
                        color={t.muted}
                        style={styles.locationIcon}
                      />
                    )}
                    <Text
                      style={[
                        styles.lastMessageText,
                        !!conversation.unreadCount && styles.lastMessageUnread,
                      ]}
                      numberOfLines={1}
                    >
                      {conversation.lastMessage}
                    </Text>
                  </View>
                </View>

                <View style={styles.rightColumn}>
                  <Text
                    style={[
                      styles.timestamp,
                      !!conversation.unreadCount && styles.timestampUnread,
                    ]}
                  >
                    {conversation.timestamp}
                  </Text>
                  {conversation.unreadCount ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>
                        {conversation.unreadCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            ))}

            {loading && CONVERSATIONS.length === 0 && (
              <ConversationListSkeleton />
            )}

            {filteredConversations.length === 0 &&
              !(loading && CONVERSATIONS.length === 0) && (
                <View style={styles.emptyState}>
                  <View style={styles.emptyIconCircle}>
                    <Feather name="message-circle" size={26} color={ORANGE} />
                  </View>
                  <Text style={styles.emptyTitle}>
                    {CONVERSATIONS.length === 0
                      ? "No messages yet"
                      : "No chats found"}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {CONVERSATIONS.length === 0
                      ? "Conversations with landlords and employers will appear here."
                      : "Try a different name."}
                  </Text>
                </View>
              )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

export default Messages;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    scrollContent: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 40,
    },

    header: { marginBottom: 20 },
    title: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 28,
      color: t.text,
    },
    subtitle: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: t.muted,
    },

    searchInputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 30,
      paddingHorizontal: 18,
      paddingVertical: 14,
      marginBottom: 24,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.text,
      padding: 0,
    },

    activeSection: { marginBottom: 24 },
    activeLabel: {
      marginBottom: 12,
      marginLeft: 4,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      letterSpacing: 1.5,
      color: t.w(0.5),
    },
    activeRow: { flexDirection: "row", gap: 20 },
    activeContact: { alignItems: "center", gap: 6 },
    activeAvatarWrapper: { position: "relative" },
    activeAvatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: t.w(0.08),
      borderWidth: 2,
      borderColor: "rgba(255,133,0,0.5)",
    },
    onlineDot: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: t.green,
      borderWidth: 2,
      borderColor: t.bg,
    },
    activeName: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Medium",
      color: t.w(0.8),
    },

    conversationList: { gap: 12 },
    conversationRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      padding: 14,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    avatarWrapper: { position: "relative" },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: t.w(0.08),
    },
    avatarInitialsBox: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    avatarInitials: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: ORANGE,
    },
    onlineDotSmall: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: t.green,
      borderWidth: 2,
      borderColor: t.bg,
    },
    conversationContent: { flex: 1, gap: 2 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    conversationName: {
      flexShrink: 1,
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    contextText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.w(0.45),
    },
    lastMessageRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 2,
    },
    locationIcon: { marginRight: 4 },
    lastMessageText: {
      flex: 1,
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    lastMessageUnread: {
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
    rightColumn: { alignItems: "flex-end", gap: 8 },
    timestamp: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.w(0.45),
    },
    timestampUnread: {
      color: t.accentText,
      fontFamily: "PlusJakartaSans-SemiBold",
    },
    unreadBadge: {
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: ORANGE,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 5,
    },
    unreadBadgeText: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Bold",
      color: "#FFFFFF",
    },

    emptyState: { alignItems: "center", paddingTop: 50, paddingHorizontal: 30 },
    emptyIconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    emptyTitle: {
      marginTop: 18,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
    },
    emptySubtitle: {
      marginTop: 6,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
  });

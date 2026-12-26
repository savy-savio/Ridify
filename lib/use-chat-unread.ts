import { useQueries } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useAuthStore } from "../store/auth-store";
import { useChatInbox } from "../store/chat-inbox-store";
import { useChatSeen } from "../store/chat-seen-store";
import { useUserStore } from "../store/user-store";
import { UNKNOWN_CHAT_NAME, chatApi, otherPersonOf } from "./api/chat";
import { chatKeys, useConversations } from "./api/queries/chat";
import { useUserDashboard } from "./api/queries/userProperties";
import { userIdFromToken } from "./token-user-id";

/** How often (ms) the app checks the chats it knows about for new messages */
const POLL_MS = 15000;
/** Only the most recent chats are checked, to keep the phone and the server relaxed */
const MAX_CHATS = 25;

/** Names that only stand in until the real name is known */
const isPlaceholder = (name?: string) =>
  !name ||
  ["Conversation", "Landlord", "Rental owner", UNKNOWN_CHAT_NAME].includes(
    name,
  );

const toMs = (iso: string) => {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
};

/**
 * Counts the messages other people sent that I have not opened yet.
 *
 * The list of chats comes from GET /api/v1/chat/conversations (chats I started AND
 * chats other people started with me). It is copied into the Messages inbox, then
 * the newest chats are checked every few seconds for new messages.
 * The server only sends ids, so names come from the chat that was opened here or
 * from the dashboard (GET /api/v1/user/dashboard), and the last message from the chat itself.
 */
export const useChatUnread = () => {
  const token = useAuthStore((s) => s.token);
  const myId = useUserStore((s) => s.profile?.id) || userIdFromToken(token);

  const inbox = useChatInbox((s) => s.byUser[myId]);
  const upsert = useChatInbox((s) => s.upsert);
  const seenAt = useChatSeen((s) => s.seenAt[myId]);
  const markSeen = useChatSeen((s) => s.markSeen);

  // 0) every conversation I am in, from the server
  const conversations = useConversations();
  const serverList = conversations.data;
  const needNames = !!serverList?.some((c) =>
    isPlaceholder(inbox?.[c.id]?.name),
  );
  const dashboard = useUserDashboard(needNames);
  const dashNames = dashboard.data?.names;

  useEffect(() => {
    if (!myId || !serverList) return;
    serverList.forEach((c) => {
      const { id: otherId, name: serverName, image } = otherPersonOf(c, myId);
      if (!otherId) return;
      const old = inbox?.[c.id];
      // the name the server sent wins, then the one we already have, then the dashboard
      const name =
        serverName ||
        (!isPlaceholder(old?.name)
          ? (old?.name ?? "")
          : (dashNames?.[otherId] ?? ""));
      if (!old) {
        upsert(myId, {
          conversationId: c.id,
          receiverId: otherId,
          name,
          image,
          context: "",
          lastMessage: "",
          lastAt: toMs(c.updatedAt),
        });
        return;
      }
      const receiverId = old.receiverId || otherId;
      if (
        receiverId !== old.receiverId ||
        (name && name !== old.name) ||
        (image && image !== old.image)
      ) {
        upsert(myId, { ...old, receiverId, name, image: image || old.image });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverList, inbox, dashNames, myId]);

  const chats = useMemo(
    () =>
      Object.values(inbox ?? {})
        .sort((a, b) => b.lastAt - a.lastAt)
        .slice(0, MAX_CHATS),
    [inbox],
  );

  // same query key as the chat screen, so both share one cached list of messages
  const results = useQueries({
    queries: chats.map((c) => ({
      queryKey: chatKeys.messages(c.conversationId),
      queryFn: ({ signal }: { signal?: AbortSignal }) =>
        chatApi.messages(c.conversationId, signal),
      enabled: !!token && !!myId,
      refetchInterval: POLL_MS,
      staleTime: 5000,
    })),
  });

  const signature = results.map((r) => r.dataUpdatedAt).join(",");

  const { counts, total } = useMemo(() => {
    const byChat: Record<string, number> = {};
    let sum = 0;
    chats.forEach((c, i) => {
      const messages = results[i]?.data ?? [];
      // chats that existed before this feature start "all read"
      const base = seenAt?.[c.conversationId] ?? c.lastAt;
      const n = messages.filter(
        (m) =>
          !m.pending &&
          !!m.senderId &&
          m.senderId !== myId &&
          toMs(m.createdAt) > base,
      ).length;
      if (n > 0) byChat[c.conversationId] = n;
      sum += n;
    });
    return { counts: byChat, total: sum };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, chats, seenAt, myId]);

  // 1) first time a chat is seen: everything in it so far counts as read
  // 2) later: keep the Messages list showing the newest message
  useEffect(() => {
    if (!myId) return;
    chats.forEach((c, i) => {
      if (seenAt?.[c.conversationId] === undefined) {
        markSeen(myId, c.conversationId, c.lastAt);
        return;
      }
      const messages = results[i]?.data;
      const last = messages?.[messages.length - 1];
      if (
        last &&
        !last.pending &&
        (toMs(last.createdAt) > c.lastAt || !c.lastMessage)
      ) {
        upsert(myId, {
          ...c,
          lastMessage: last.text,
          lastAt: toMs(last.createdAt),
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, chats, seenAt, myId]);

  return {
    total,
    counts,
    /** true while the very first list of conversations is loading */
    loading: conversations.isLoading,
    refresh: () => conversations.refetch(),
  };
};

/** Options for the Chats tab: a count badge when there is something unread */
export const chatTabBadge = (total: number) =>
  total > 0
    ? {
        tabBarBadge: total > 99 ? "99+" : total,
        tabBarBadgeStyle: {
          backgroundColor: "#EF4444",
          color: "#FFFFFF",
          fontSize: 10,
          fontFamily: "PlusJakartaSans-Bold",
          minWidth: 18,
          height: 18,
          lineHeight: 17,
          borderRadius: 9,
        },
      }
    : { tabBarBadge: undefined };

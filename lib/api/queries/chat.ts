import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { ApiConversation, ApiMessage, chatApi } from "../chat";
import { ApiError } from "../client";

export const chatKeys = {
  all: ["chat"] as const,
  list: ["chat", "conversations"] as const,
  conversation: (receiverId: string) =>
    ["chat", "conversation", receiverId] as const,
  messages: (conversationId: string) =>
    ["chat", "messages", conversationId] as const,
};

/** How often (in ms) an open chat asks the server for new messages */
export const CHAT_POLL_INTERVAL = 5000;

/** How often (in ms) the list of my conversations is refreshed */
export const CONVERSATIONS_POLL_INTERVAL = 15000;

/** Every conversation I am part of (GET /api/v1/chat/conversations), newest first */
export const useConversations = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<ApiConversation[]>({
    queryKey: chatKeys.list,
    queryFn: ({ signal }) => chatApi.conversations(signal),
    enabled: hasToken,
    refetchInterval: CONVERSATIONS_POLL_INTERVAL,
    staleTime: 5000,
  });
};

/**
 * Finds or creates the conversation with `receiverId` (the other person's USER id).
 * The endpoint is safe to call every time, and the conversation id never changes,
 * so the answer is cached for as long as the app is open.
 */
export const useConversation = (receiverId?: string) => {
  const qc = useQueryClient();
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<ApiConversation>({
    queryKey: chatKeys.conversation(receiverId ?? ""),
    queryFn: async () => {
      const convo = await chatApi.openConversation(receiverId as string);
      qc.invalidateQueries({ queryKey: chatKeys.list });
      return convo;
    },
    enabled: hasToken && !!receiverId,
    staleTime: Infinity,
  });
};

/**
 * Every message in a conversation, oldest first.
 * Pass poll = false (e.g. when the screen is not in front) to stop the refreshing.
 */
export const useMessages = (conversationId?: string, poll = true) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<ApiMessage[]>({
    queryKey: chatKeys.messages(conversationId ?? ""),
    queryFn: ({ signal }) => chatApi.messages(conversationId as string, signal),
    enabled: hasToken && !!conversationId,
    refetchInterval: poll ? CHAT_POLL_INTERVAL : false,
    staleTime: 0,
  });
};

/**
 * Sends a text message. The bubble shows up straight away (marked `pending`),
 * then is swapped for the saved message. If the server says no, the bubble is
 * removed and the error is thrown so the screen can tell the user.
 */
export const useSendMessage = (conversationId?: string, senderId?: string) => {
  const qc = useQueryClient();
  const key = chatKeys.messages(conversationId ?? "");

  return useMutation({
    mutationFn: (text: string) => {
      if (!conversationId) {
        throw new ApiError("The chat is not ready yet. Please try again.", 0);
      }
      return chatApi.sendMessage(conversationId, text);
    },

    onMutate: async (text) => {
      // stop a refresh that is already running from wiping the bubble we add
      await qc.cancelQueries({ queryKey: key });
      const optimisticId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      qc.setQueryData<ApiMessage[]>(key, (old = []) => [
        ...old,
        {
          id: optimisticId,
          conversationId: conversationId ?? "",
          senderId: senderId ?? "",
          text,
          createdAt: now,
          updatedAt: now,
          pending: true,
        },
      ]);
      return { optimisticId };
    },

    onSuccess: (saved, _text, ctx) => {
      qc.setQueryData<ApiMessage[]>(key, (old = []) =>
        old.map((m) => (m.id === ctx?.optimisticId ? saved : m)),
      );
    },

    onError: (_error, _text, ctx) => {
      qc.setQueryData<ApiMessage[]>(key, (old = []) =>
        old.filter((m) => m.id !== ctx?.optimisticId),
      );
    },

    // either way, line up with what the server really has
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key });
    },
  });
};

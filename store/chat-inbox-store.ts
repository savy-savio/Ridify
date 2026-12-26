import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStateStorage } from "./storage";

/**
 * The server has no "list my conversations" endpoint, so the app remembers
 * every chat that has at least one message. The Messages tab reads from here.
 * Chats are kept per signed-in user, so two accounts on one phone never mix.
 */
export interface InboxChat {
  /** the conversation id from the server (one per pair of people) */
  conversationId: string;
  /** the OTHER person's user id, empty if the chat was opened from a notification */
  receiverId: string;
  name: string;
  /** the other person's profile picture (url), if they have one */
  image?: string;
  context: string;
  lastMessage: string;
  /** time of the last message (ms) */
  lastAt: number;
}

interface InboxState {
  byUser: Record<string, Record<string, InboxChat>>;
  upsert: (userId: string, chat: InboxChat) => void;
  clearUser: (userId: string) => void;
}

export const useChatInbox = create<InboxState>()(
  persist(
    (set) => ({
      byUser: {},
      upsert: (userId, chat) => {
        if (!userId || !chat.conversationId) return;
        set((s) => {
          const mine = s.byUser[userId] ?? {};
          const old = mine[chat.conversationId];
          // keep the old name / context when the new call does not know them
          const next: InboxChat = {
            ...chat,
            name: chat.name || old?.name || "Conversation",
            image: chat.image || old?.image || "",
            context: chat.context || old?.context || "",
            receiverId: chat.receiverId || old?.receiverId || "",
          };
          if (
            old &&
            old.name === next.name &&
            (old.image ?? "") === (next.image ?? "") &&
            old.context === next.context &&
            old.receiverId === next.receiverId &&
            old.lastMessage === next.lastMessage &&
            old.lastAt === next.lastAt
          ) {
            return s; // nothing changed
          }
          return {
            byUser: {
              ...s.byUser,
              [userId]: { ...mine, [chat.conversationId]: next },
            },
          };
        });
      },
      clearUser: (userId) =>
        set((s) => {
          const { [userId]: _removed, ...rest } = s.byUser;
          return { byUser: rest };
        }),
    }),
    {
      name: "ridify.chatInbox",
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({ byUser: s.byUser }),
    },
  ),
);

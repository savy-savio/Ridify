import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStateStorage } from "./storage";

/**
 * Remembers, for every chat, the time of the newest message this person has
 * already seen. Anything from the other person that is newer than that is
 * "unread" and shows on the Chats tab and in the Messages list.
 * Kept per signed-in user, like the chat inbox.
 */
interface SeenState {
  seenAt: Record<string, Record<string, number>>;
  /** never moves backwards */
  markSeen: (userId: string, conversationId: string, at: number) => void;
  clearUser: (userId: string) => void;
}

export const useChatSeen = create<SeenState>()(
  persist(
    (set) => ({
      seenAt: {},
      markSeen: (userId, conversationId, at) => {
        if (!userId || !conversationId || !Number.isFinite(at)) return;
        set((s) => {
          const mine = s.seenAt[userId] ?? {};
          if ((mine[conversationId] ?? -1) >= at) return s; // nothing new
          return {
            seenAt: {
              ...s.seenAt,
              [userId]: { ...mine, [conversationId]: at },
            },
          };
        });
      },
      clearUser: (userId) =>
        set((s) => {
          const { [userId]: _removed, ...rest } = s.seenAt;
          return { seenAt: rest };
        }),
    }),
    {
      name: "ridify.chatSeen",
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({ seenAt: s.seenAt }),
    },
  ),
);

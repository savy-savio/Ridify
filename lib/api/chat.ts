/**
 * Chat endpoints (all need login: the token is sent automatically).
 *
 *   POST /api/v1/chat/conversation              finds OR creates the conversation with `receiverId`
 *                                               (safe to call every time a chat is opened)
 *   POST /api/v1/chat/message                   saves a message in a conversation
 *   GET  /api/v1/chat/messages/{conversationId} every message, oldest first (no pagination yet)
 *   GET  /api/v1/chat/conversations             every conversation I am part of (started or received),
 *                                               newest activity first, no pagination
 *
 * The sender is always taken from the access token, never from the request body.
 */
import { api } from "./http";

/** A person as the server may describe them (any of these name fields) */
export interface ChatUserRef {
  _id?: string;
  id?: string;
  fullName?: string;
  name?: string;
  image?: string;
}

export interface ApiConversation {
  id: string;
  /** the two people in the chat (one of them is me) */
  userOneId: string;
  userTwoId: string;
  /**
   * Optional: if the server sends the people's details, the Messages tab shows their names.
   * Either `otherUser` (the person who is not me) or `userOne` / `userTwo`.
   */
  otherUser?: ChatUserRef;
  userOne?: ChatUserRef;
  userTwo?: ChatUserRef;
  createdAt: string;
  updatedAt: string;
}

/** Shown when the name of the other person is not known yet */
export const UNKNOWN_CHAT_NAME = "Ridify user";

/** The other person in a conversation: their id, and their name and picture if the server sent them */
export const otherPersonOf = (c: ApiConversation, myId: string) => {
  const mineIsOne = c.userOneId === myId;
  const id = mineIsOne ? c.userTwoId : c.userOneId;
  const ref = c.otherUser ?? (mineIsOne ? c.userTwo : c.userOne);
  const name = (ref?.fullName || ref?.name || "").trim();
  const image = (ref?.image || "").trim();
  return { id, name, image };
};

export interface ApiMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: string;
  updatedAt: string;
  /** only true for a message that is still being sent (added by the app, never by the server) */
  pending?: boolean;
}

// ---------- server shapes ----------

/**
 * The server is not consistent: POST /chat/message returns the words in
 * `content`, while GET /chat/messages returns them in `text`.
 * toMessage() accepts both, so the screens only ever see `text`.
 */
interface ServerMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content?: string;
  text?: string;
  createdAt: string;
  updatedAt: string;
}

interface ConversationResponse {
  success: boolean;
  conversation: ApiConversation;
}

interface ConversationsResponse {
  success: boolean;
  count: number;
  /** the server now sends the list as formattedConversations (each with otherUser) */
  formattedConversations?: ApiConversation[];
  conversations?: ApiConversation[];
}

interface SendMessageResponse {
  success: boolean;
  message: ServerMessage;
}

interface MessagesResponse {
  success: boolean;
  messages: ServerMessage[];
}

const toMessage = (m: ServerMessage): ApiMessage => ({
  id: m.id,
  conversationId: m.conversationId,
  senderId: m.senderId,
  text: m.text ?? m.content ?? "",
  createdAt: m.createdAt,
  updatedAt: m.updatedAt,
});

export const chatApi = {
  /** Finds the conversation between me and `receiverId`, or creates it. Always returns it. */
  openConversation: async (receiverId: string): Promise<ApiConversation> => {
    const res = await api.post<ConversationResponse>(
      "/api/v1/chat/conversation",
      {
        receiverId,
      },
    );
    return res.conversation;
  },

  /** Every conversation I am part of, most recently updated first. Empty array if none. */
  conversations: async (signal?: AbortSignal): Promise<ApiConversation[]> => {
    const res = await api.get<ConversationsResponse>(
      "/api/v1/chat/conversations",
      {
        signal,
      },
    );
    return res.formattedConversations ?? res.conversations ?? [];
  },

  /** Saves a message. A 403 means the conversation does not exist or I am not part of it. */
  sendMessage: async (
    conversationId: string,
    content: string,
  ): Promise<ApiMessage> => {
    const res = await api.post<SendMessageResponse>("/api/v1/chat/message", {
      conversationId,
      content,
    });
    return toMessage(res.message);
  },

  /** Every message in the conversation, oldest first. Empty array if there are none. */
  messages: async (
    conversationId: string,
    signal?: AbortSignal,
  ): Promise<ApiMessage[]> => {
    const res = await api.get<MessagesResponse>(
      `/api/v1/chat/messages/${encodeURIComponent(conversationId)}`,
      { signal },
    );
    return (res.messages ?? []).map(toMessage);
  },
};

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

export type MessageStatus = 'sent' | 'delivered' | 'read'

interface BaseMessage {
  id: string
  fromMe: boolean
  createdAt: number
}

export interface TextMessage extends BaseMessage {
  type: 'text'
  text: string
  status?: MessageStatus
}

export interface ImageMessage extends BaseMessage {
  type: 'image'
  uri: string
  status?: MessageStatus
}

export interface LocationMessage extends BaseMessage {
  type: 'location'
  address: string
}

export type ChatMessage = TextMessage | ImageMessage | LocationMessage

export type NewMessagePayload =
  | { type: 'text'; text: string }
  | { type: 'image'; uri: string }
  | { type: 'location'; address: string }

export interface Conversation {
  id: string
  name: string
  context?: string // e.g. "AC Technician · Lekki"
  messages: ChatMessage[]
  updatedAt: number
}

const STORAGE_KEY = 'ridify.chats.v1'

const STATUS_RANK: Record<MessageStatus, number> = {
  sent: 0,
  delivered: 1,
  read: 2,
}

interface ChatContextValue {
  conversations: Record<string, Conversation>
  /** Conversations sorted by latest activity, handy for a chats list screen */
  conversationList: Conversation[]
  loaded: boolean
  openConversation: (
    id: string,
    meta?: { name?: string; context?: string }
  ) => void
  getConversation: (id?: string) => Conversation | undefined
  sendMessage: (id: string, payload: NewMessagePayload) => void
  receiveMessage: (id: string, payload: NewMessagePayload) => void
  updateMyMessagesStatus: (id: string, status: MessageStatus) => void
  /** Removes every conversation (used when the account is deleted) */
  clearConversations: () => void
}

const ChatContext = createContext<ChatContextValue>({
  conversations: {},
  conversationList: [],
  loaded: false,
  openConversation: () => {},
  getConversation: () => undefined,
  sendMessage: () => {},
  receiveMessage: () => {},
  updateMyMessagesStatus: () => {},
  clearConversations: () => {},
})

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

const appendMessage = (
  prev: Record<string, Conversation>,
  id: string,
  payload: NewMessagePayload,
  fromMe: boolean
): Record<string, Conversation> => {
  const existing: Conversation = prev[id] ?? {
    id,
    name: 'Conversation',
    messages: [],
    updatedAt: Date.now(),
  }

  const message = {
    ...payload,
    id: makeId(),
    fromMe,
    createdAt: Date.now(),
    ...(fromMe && payload.type !== 'location'
      ? { status: 'sent' as MessageStatus }
      : {}),
  } as ChatMessage

  return {
    ...prev,
    [id]: {
      ...existing,
      messages: [...existing.messages, message],
      updatedAt: message.createdAt,
    },
  }
}

const ChatProvider = ({ children }: { children: ReactNode }) => {
  const [conversations, setConversations] = useState<
    Record<string, Conversation>
  >({})
  const [loaded, setLoaded] = useState(false)

  // Load saved chats once on app start
  useEffect(() => {
    let active = true
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (active && raw) {
          try {
            const stored = JSON.parse(raw) as Record<string, Conversation>
            // keep anything created before loading finished
            setConversations((prev) => ({ ...prev, ...stored }))
          } catch {
            // ignore corrupted data
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  // Save whenever chats change
  useEffect(() => {
    if (!loaded) return
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)).catch(
      () => {}
    )
  }, [conversations, loaded])

  const openConversation = useCallback(
    (id: string, meta?: { name?: string; context?: string }) => {
      setConversations((prev) => {
        const existing = prev[id]
        if (!existing) {
          return {
            ...prev,
            [id]: {
              id,
              name: meta?.name ?? 'Conversation',
              context: meta?.context,
              messages: [],
              updatedAt: Date.now(),
            },
          }
        }
        const name = meta?.name ?? existing.name
        const context = meta?.context ?? existing.context
        if (name === existing.name && context === existing.context) {
          return prev // nothing changed
        }
        return { ...prev, [id]: { ...existing, name, context } }
      })
    },
    []
  )

  const getConversation = useCallback(
    (id?: string) => (id ? conversations[id] : undefined),
    [conversations]
  )

  // TODO: when you add a backend (Firebase, Supabase, websockets...), send the
  // message to it here as well, and call receiveMessage() when one arrives.
  const sendMessage = useCallback((id: string, payload: NewMessagePayload) => {
    setConversations((prev) => appendMessage(prev, id, payload, true))
  }, [])

  const receiveMessage = useCallback(
    (id: string, payload: NewMessagePayload) => {
      setConversations((prev) => appendMessage(prev, id, payload, false))
    },
    []
  )

  // Raises the delivery status of all my messages (never lowers it)
  const updateMyMessagesStatus = useCallback(
    (id: string, status: MessageStatus) => {
      setConversations((prev) => {
        const existing = prev[id]
        if (!existing) return prev
        let changed = false
        const messages = existing.messages.map((m) => {
          if (!m.fromMe || m.type === 'location') return m
          const current = m.status ?? 'sent'
          if (STATUS_RANK[status] > STATUS_RANK[current]) {
            changed = true
            return { ...m, status }
          }
          return m
        })
        return changed ? { ...prev, [id]: { ...existing, messages } } : prev
      })
    },
    []
  )

  const conversationList = useMemo(
    () =>
      Object.values(conversations).sort((a, b) => b.updatedAt - a.updatedAt),
    [conversations]
  )

  const clearConversations = useCallback(() => setConversations({}), [])

  return (
    <ChatContext.Provider
      value={{
        conversations,
        conversationList,
        loaded,
        openConversation,
        getConversation,
        sendMessage,
        receiveMessage,
        updateMyMessagesStatus,
        clearConversations,
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}

export const useChats = () => useContext(ChatContext)

export default ChatProvider
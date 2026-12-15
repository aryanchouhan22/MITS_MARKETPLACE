import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

export type InboxRow = {
  conversation_id: string
  listing_id: string
  listing_title: string
  listing_status: string
  partner_id: string
  partner_name: string
  partner_avatar: string | null
  last_message_at: string | null
  last_message_body: string | null
  unread_count: number
}

type ChatState = {
  inbox: InboxRow[]
  loaded: boolean
  unreadTotal: number
  reload: () => Promise<void>
}

const ChatContext = createContext<ChatState | null>(null)

export function ChatProvider({ children }: { children: ReactNode }) {
  const { session, eligible } = useAuth()
  const [inbox, setInbox] = useState<InboxRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const userId = session?.user.id

  const reload = useCallback(async () => {
    if (!userId || !eligible) {
      setInbox([])
      setLoaded(false)
      return
    }
    const { data } = await supabase.rpc('get_inbox')
    const rows = ((data ?? []) as InboxRow[]).map((r) => ({
      ...r,
      unread_count: Number(r.unread_count),
    }))
    setInbox(rows)
    setLoaded(true)
  }, [userId, eligible])

  useEffect(() => {
    void reload()
    if (!userId || !eligible) return

    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void reload(), 400)
    }
    const channel = supabase
      .channel(`inbox-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, schedule)
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [userId, eligible, reload])

  const unreadTotal = inbox.reduce((n, r) => n + r.unread_count, 0)

  return (
    <ChatContext.Provider value={{ inbox, loaded, unreadTotal, reload }}>
      {children}
    </ChatContext.Provider>
  )
}

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat must be used inside ChatProvider')
  return ctx
}
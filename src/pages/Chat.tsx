import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, Send, ShieldAlert } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { useChat } from '../features/chat/ChatContext'
import ConversationList from '../features/chat/ConversationList'
import ReportBox from '../components/ReportBox'
import { errMessage } from '../lib/format'

type Msg = {
  id: string
  sender_id: string
  body: string
  created_at: string
  read_at: string | null
}

const PAGE = 50
const COLUMNS = 'id, sender_id, body, created_at, read_at'

function merge(prev: Msg[], incoming: Msg[]): Msg[] {
  const map = new Map(prev.map((m) => [m.id, m]))
  incoming.forEach((m) => map.set(m.id, { ...map.get(m.id), ...m }))
  return [...map.values()].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  )
}

export default function Chat() {
  const { id } = useParams()
  const { session } = useAuth()
  const me = session?.user.id ?? ''
  const { inbox, loaded, reload } = useChat()
  const row = inbox.find((r) => r.conversation_id === id)

  const [messages, setMessages] = useState<Msg[]>([])
  const [hasOlder, setHasOlder] = useState(false)
  const [loadingMsgs, setLoadingMsgs] = useState(true)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState(false)
  const clientIdRef = useRef<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const markRead = useCallback(async () => {
    if (!id) return
    await supabase.rpc('mark_conversation_read', { p_conversation_id: id })
    void reload()
  }, [id, reload])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoadingMsgs(true)

    supabase
      .from('messages')
      .select(COLUMNS)
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(PAGE)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) setError(errMessage(error))
        const rows = (data ?? []) as Msg[]
        setMessages(merge([], rows))
        setHasOlder(rows.length === PAGE)
        setLoadingMsgs(false)
        void markRead()
      })

    const channel = supabase
      .channel(`chat-${id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        (payload) => {
          const m = payload.new as Msg
          setMessages((prev) => merge(prev, [m]))
          if (m.sender_id !== me) void markRead()
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        (payload) => setMessages((prev) => merge(prev, [payload.new as Msg]))
      )
      .subscribe()

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
    }
  }, [id, me, markRead])

  const lastId = messages[messages.length - 1]?.id
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lastId])

  const partnerId = row?.partner_id
  useEffect(() => {
    if (!partnerId) return
    supabase
      .from('blocked_users')
      .select('blocked_id')
      .eq('blocked_id', partnerId)
      .maybeSingle()
      .then(({ data }) => setBlocked(!!data))
  }, [partnerId])

  const loadOlder = async () => {
    const oldest = messages[0]
    if (!id || !oldest) return
    const { data } = await supabase
      .from('messages')
      .select(COLUMNS)
      .eq('conversation_id', id)
      .lt('created_at', oldest.created_at)
      .order('created_at', { ascending: false })
      .limit(PAGE)
    const rows = (data ?? []) as Msg[]
    setMessages((prev) => merge(prev, rows))
    setHasOlder(rows.length === PAGE)
  }

  const send = async () => {
    const body = text.trim()
    if (!body || sending || !id) return
    setSending(true)
    setError(null)
    if (!clientIdRef.current) clientIdRef.current = crypto.randomUUID()

    const { data, error } = await supabase.rpc('send_message', {
      p_conversation_id: id,
      p_body: body,
      p_client_id: clientIdRef.current,
    })
    if (error) {
      setError(errMessage(error))
      setSending(false)
      return
    }
    clientIdRef.current = null
    setMessages((prev) =>
      merge(prev, [
        { id: data as string, sender_id: me, body, created_at: new Date().toISOString(), read_at: null },
      ])
    )
    setText('')
    setSending(false)
    void reload()
  }

  const toggleBlock = async () => {
    if (!row) return
    if (!blocked && !window.confirm(`Block ${row.partner_name}? Neither of you will be able to message the other.`))
      return
    const { error } = await supabase.rpc(blocked ? 'unblock_user' : 'block_user', {
      p_user_id: row.partner_id,
    })
    if (error) setError(errMessage(error))
    else setBlocked(!blocked)
  }

  const closed = row ? !['active', 'sold'].includes(row.listing_status) : false
  const lastMineSeen = [...messages].reverse().find((m) => m.sender_id === me && m.read_at)?.id

  return (
    <div
      className="grid h-[calc(100dvh-195px)] min-h-[440px] overflow-hidden rounded-[22px] border md:h-[calc(100dvh-165px)] md:grid-cols-[330px_1fr]"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
    >
      {/* Desktop conversation sidebar */}
      <div className="hidden h-full min-h-0 md:block">
        <ConversationList activeId={id} />
      </div>

      {/* Active chat pane */}
      <div className="flex h-full min-h-0 flex-col">
        {!loaded ? (
          <div className="grid flex-1 place-items-center text-sm" style={{ color: 'var(--ink2)' }}>
            Loading...
          </div>
        ) : !row ? (
          <div className="grid flex-1 place-items-center p-6 text-center">
            <div className="space-y-3">
              <p className="font-display text-lg font-bold">Conversation not found.</p>
              <Link to="/inbox" className="btn-ghost h-10 px-4 text-sm">
                Back to inbox
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div
              className="flex items-center gap-2.5 border-b px-3 py-2.5 md:px-4"
              style={{ borderColor: 'var(--line)' }}
            >
              <Link
                to="/inbox"
                aria-label="Back to messages"
                className="grid size-9 shrink-0 place-items-center rounded-xl md:hidden"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--ink)' }}
              >
                <ChevronLeft className="size-5" />
              </Link>
              <span
                className="font-display grid size-10 shrink-0 place-items-center rounded-full text-sm font-extrabold"
                style={{ backgroundColor: '#ffe9a8', color: '#0e1330' }}
              >
                {(row.partner_name?.[0] || 'S').toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-sm md:text-base">{row.partner_name}</b>
                <Link
                  to={`/products/${row.listing_id}`}
                  className="block truncate text-xs font-semibold hover:underline"
                  style={{ color: 'var(--cobalt)' }}
                >
                  About: {row.listing_title}
                </Link>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs">
                <button onClick={toggleBlock} className="btn-ghost h-8 px-2.5 text-xs">
                  {blocked ? 'Unblock' : 'Block'}
                </button>
              </div>
            </div>

            {/* Listing safety sub-bar */}
            <div
              className="flex items-center justify-between gap-2 border-b px-4 py-1.5 text-[11px]"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink2)' }}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                <ShieldAlert className="size-3.5 shrink-0" style={{ color: 'var(--cobalt)' }} />
                Meet on campus &amp; never share OTPs.
              </span>
              <ReportBox targetType="conversation" targetId={row.conversation_id} />
            </div>

            {/* Message log */}
            <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
              {hasOlder && (
                <div className="pb-2 text-center">
                  <button onClick={loadOlder} className="btn-ghost h-8 px-3 text-xs">
                    Load older messages
                  </button>
                </div>
              )}

              {loadingMsgs && (
                <p className="py-6 text-center text-sm" style={{ color: 'var(--ink2)' }}>
                  Loading...
                </p>
              )}

              {!loadingMsgs && messages.length === 0 && (
                <p className="py-10 text-center text-sm" style={{ color: 'var(--ink2)' }}>
                  Say hello and agree on a safe public place to meet.
                </p>
              )}

              {messages.map((m) => {
                const mine = m.sender_id === me
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] px-3.5 py-2 text-[15px] leading-snug ${
                        mine
                          ? 'rounded-[18px] rounded-br-[5px]'
                          : 'rounded-[18px] rounded-bl-[5px]'
                      }`}
                      style={
                        mine
                          ? { backgroundColor: 'var(--mine)', color: 'var(--mine-ink)' }
                          : { backgroundColor: 'var(--bg2)', color: 'var(--ink)' }
                      }
                    >
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p
                        className="mt-1 text-right text-[10px] opacity-75"
                      >
                        {new Date(m.created_at).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {m.id === lastMineSeen ? ' · Seen' : ''}
                      </p>
                    </div>
                  </div>
                )
              })}
              <div ref={bottomRef} />
            </div>

            {error && <p className="alert-error mx-3 mb-2">{error}</p>}

            {/* Composer */}
            {closed ? (
              <p
                className="border-t p-3 text-center text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink2)' }}
              >
                This listing is no longer available, so the chat is closed.
              </p>
            ) : blocked ? (
              <p
                className="border-t p-3 text-center text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink2)' }}
              >
                You blocked this user. Unblock to send messages.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void send()
                }}
                className="flex items-center gap-2 border-t p-3"
                style={{ borderColor: 'var(--line)' }}
              >
                <input
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value)
                    clientIdRef.current = null
                  }}
                  maxLength={2000}
                  placeholder="Write a message"
                  aria-label="Message"
                  autoComplete="off"
                  className="field-input h-11 flex-1 rounded-full px-4 py-0"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  aria-label="Send message"
                  className="btn-primary grid size-11 shrink-0 place-items-center rounded-full p-0"
                >
                  <Send className="size-4" />
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}

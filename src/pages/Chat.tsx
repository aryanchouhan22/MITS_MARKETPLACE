import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { useChat } from '../features/chat/ChatContext'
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

  if (!loaded) return <p>Loading...</p>
  if (!row)
    return (
      <p>
        Conversation not found.{' '}
        <Link to="/inbox" className="text-blue-700">
          Back to inbox
        </Link>
      </p>
    )

  const closed = !['active', 'sold'].includes(row.listing_status)
  const lastMineSeen = [...messages].reverse().find((m) => m.sender_id === me && m.read_at)?.id

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to="/inbox" className="text-sm text-blue-700">
            Inbox
          </Link>
          <h1 className="truncate text-xl font-bold">{row.partner_name}</h1>
          <Link to={`/products/${row.listing_id}`} className="block truncate text-sm text-gray-600">
            About: {row.listing_title}
          </Link>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
          <button onClick={toggleBlock} className="rounded border px-2 py-1">
            {blocked ? 'Unblock' : 'Block'}
          </button>
          <ReportBox targetType="conversation" targetId={row.conversation_id} />
        </div>
      </div>

      <div className="h-[55vh] space-y-2 overflow-y-auto rounded border p-3">
        {hasOlder && (
          <div className="text-center">
            <button onClick={loadOlder} className="rounded border px-3 py-1 text-sm">
              Load older messages
            </button>
          </div>
        )}
        {loadingMsgs && <p className="text-center text-sm">Loading...</p>}
        {!loadingMsgs && messages.length === 0 && (
          <p className="py-6 text-center text-sm text-gray-500">
            No messages yet. Say hello and agree on a safe public place to meet.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === me
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-lg px-3 py-2 ${
                  mine ? 'bg-blue-600 text-white' : 'bg-gray-100'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-1 text-xs ${mine ? 'text-blue-100' : 'text-gray-500'}`}>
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

      {error && <p className="rounded bg-red-100 p-2 text-red-800">{error}</p>}

      {closed ? (
        <p className="rounded bg-gray-100 p-3 text-sm">This listing is no longer available, so the chat is closed.</p>
      ) : blocked ? (
        <p className="rounded bg-gray-100 p-3 text-sm">You blocked this user. Unblock to send messages.</p>
      ) : (
        <div className="flex gap-2">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              clientIdRef.current = null
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void send()
              }
            }}
            maxLength={2000}
            rows={2}
            placeholder="Type a message"
            className="flex-1 rounded border px-3 py-2"
          />
          <button
            onClick={send}
            disabled={sending || !text.trim()}
            className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {sending ? '...' : 'Send'}
          </button>
        </div>
      )}
      <p className="text-xs text-gray-500">
        Never share passwords or OTPs. Meet in a public place on campus and inspect the item before paying.
      </p>
    </div>
  )
}
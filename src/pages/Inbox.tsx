import { Link } from 'react-router-dom'
import { useChat } from '../features/chat/ChatContext'

export default function Inbox() {
  const { inbox, loaded } = useChat()
  const rows = inbox.filter((r) => r.last_message_at)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Inbox</h1>
      {!loaded && <p>Loading...</p>}
      {loaded && rows.length === 0 && (
        <p className="py-10 text-center text-gray-500">No conversations yet.</p>
      )}
      <div className="space-y-2">
        {rows.map((r) => (
          <Link
            key={r.conversation_id}
            to={`/chat/${r.conversation_id}`}
            className="block rounded border p-3 hover:bg-gray-50"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-medium">{r.partner_name}</p>
              {r.unread_count > 0 && (
                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs text-white">
                  {r.unread_count}
                </span>
              )}
            </div>
            <p className="truncate text-sm text-gray-600">About: {r.listing_title}</p>
            <p className="truncate text-sm">{r.last_message_body}</p>
            <p className="text-xs text-gray-500">
              {new Date(r.last_message_at as string).toLocaleString('en-IN', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </p>
          </Link>
        ))}
      </div>
    </div>
  )
}
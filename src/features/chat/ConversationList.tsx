import { Link } from 'react-router-dom'
import { useChat } from './ChatContext'
import { useI18n } from '../../lib/i18n'

export default function ConversationList({ activeId }: { activeId?: string }) {
  const { inbox, loaded } = useChat()
  const { t } = useI18n()
  const rows = inbox.filter((r) => r.last_message_at || r.conversation_id === activeId)

  return (
    <div
      className="flex h-full flex-col overflow-hidden md:border-r"
      style={{ borderColor: 'var(--line)' }}
    >
      <div className="border-b px-4 py-3.5" style={{ borderColor: 'var(--line)' }}>
        <h1 className="font-display text-2xl font-extrabold">{t('messages')}</h1>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!loaded && (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-16 w-full rounded-xl" />
            ))}
          </div>
        )}

        {loaded && rows.length === 0 && (
          <div className="px-6 py-12 text-center">
            <p className="font-bold">{t('noConvs')}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--ink2)' }}>
              {t('noConvsSub')}
            </p>
          </div>
        )}

        {rows.map((r) => {
          const isActive = r.conversation_id === activeId
          return (
            <Link
              key={r.conversation_id}
              to={`/chat/${r.conversation_id}`}
              className="flex items-center gap-3 border-b px-4 py-3.5 transition-colors"
              style={{
                borderColor: 'var(--line)',
                backgroundColor: isActive ? 'var(--cobalt-l)' : 'transparent',
              }}
            >
              <span
                className="font-display grid size-11 shrink-0 place-items-center rounded-full text-base font-extrabold"
                style={{ backgroundColor: '#ffe9a8', color: '#0e1330' }}
              >
                {(r.partner_name?.[0] || 'S').toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <b className="truncate text-sm">{r.partner_name}</b>
                  {r.unread_count > 0 && (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none"
                      style={{ backgroundColor: 'var(--cobalt)', color: 'var(--cobalt-ink)' }}
                    >
                      {r.unread_count}
                    </span>
                  )}
                </div>
                <small className="block truncate text-xs font-semibold" style={{ color: 'var(--cobalt)' }}>
                  {r.listing_title}
                </small>
                <small className="block truncate text-xs" style={{ color: 'var(--ink2)' }}>
                  {r.last_message_body ?? 'No messages yet'}
                </small>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

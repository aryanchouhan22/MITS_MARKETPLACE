import { MessageCircle } from 'lucide-react'
import ConversationList from '../features/chat/ConversationList'
import { useI18n } from '../lib/i18n'

export default function Inbox() {
  const { t } = useI18n()

  return (
    <div
      className="grid h-[calc(100dvh-195px)] min-h-[440px] overflow-hidden rounded-[22px] border md:h-[calc(100dvh-165px)] md:grid-cols-[330px_1fr]"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
    >
      <ConversationList />
      <div className="hidden place-items-center p-8 text-center md:grid">
        <div className="max-w-xs space-y-2">
          <span
            className="mx-auto grid size-14 place-items-center rounded-2xl"
            style={{ backgroundColor: 'var(--cobalt-l)', color: 'var(--cobalt)' }}
          >
            <MessageCircle className="size-7" />
          </span>
          <p className="font-display text-lg font-bold">{t('selectConv')}</p>
          <p className="text-sm" style={{ color: 'var(--ink2)' }}>
            {t('selectConvSub')}
          </p>
        </div>
      </div>
    </div>
  )
}

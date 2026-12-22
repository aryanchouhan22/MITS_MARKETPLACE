import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { errMessage } from '../lib/format'

const REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'scam', label: 'Scam or fraud' },
  { value: 'prohibited_item', label: 'Prohibited item' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'wrong_info', label: 'Wrong or misleading information' },
  { value: 'other', label: 'Other' },
]

type Props = {
  targetType: 'listing' | 'user' | 'conversation' | 'message'
  targetId: string
}

export default function ReportBox({ targetType, targetId }: Props) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('spam')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async () => {
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('report_content', {
      p_target_type: targetType,
      p_target_id: targetId,
      p_reason: reason,
      p_details: details.trim() || null,
    })
    if (error) setError(errMessage(error))
    else setDone(true)
    setBusy(false)
  }

  if (done)
    return (
      <p className="text-xs font-semibold" style={{ color: 'var(--ok)' }}>
        Thanks. Your report was sent to the admins.
      </p>
    )

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="shrink-0 text-xs font-semibold underline underline-offset-2"
        style={{ color: 'var(--danger-ink)' }}
      >
        Report
      </button>
    )

  return (
    <div
      className="mt-2 space-y-2 rounded-xl border p-3 text-xs"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
    >
      <p className="font-bold">Report this {targetType}</p>
      {targetType === 'conversation' && (
        <p style={{ color: 'var(--ink2)' }}>
          Recent messages from this chat will be shared with admins to review your report.
        </p>
      )}
      <select
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="field-input py-1.5 text-xs"
      >
        {REASONS.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={1000}
        rows={2}
        placeholder="Details (optional)"
        className="field-input py-1.5 text-xs"
      />
      {error && <p className="alert-error">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={busy}
          className="h-8 rounded-lg bg-red-600 px-3 text-xs font-bold text-white disabled:opacity-50"
        >
          {busy ? 'Sending...' : 'Send report'}
        </button>
        <button onClick={() => setOpen(false)} className="btn-ghost h-8 px-3 text-xs">
          Cancel
        </button>
      </div>
    </div>
  )
}

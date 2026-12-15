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

  if (done) return <p className="text-sm text-green-700">Thanks. Your report was sent to the admins.</p>

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="text-sm text-red-700 underline">
        Report
      </button>
    )

  return (
    <div className="space-y-2 rounded border p-3 text-sm">
      <p className="font-medium">Report this {targetType}</p>
      {targetType === 'conversation' && (
        <p className="text-gray-600">
          Recent messages from this chat will be shared with admins to review your report.
        </p>
      )}
      <select
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="w-full rounded border px-2 py-1"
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
        rows={3}
        placeholder="Details (optional)"
        className="w-full rounded border px-2 py-1"
      />
      {error && <p className="rounded bg-red-100 p-2 text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={busy}
          className="rounded bg-red-600 px-3 py-1 text-white disabled:opacity-50"
        >
          {busy ? 'Sending...' : 'Send report'}
        </button>
        <button onClick={() => setOpen(false)} className="rounded border px-3 py-1">
          Cancel
        </button>
      </div>
    </div>
  )
}
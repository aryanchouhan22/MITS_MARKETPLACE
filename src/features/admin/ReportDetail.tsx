import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { errMessage } from '../../lib/format'

export type Report = {
  id: string
  target_type: 'listing' | 'user' | 'conversation' | 'message'
  target_id: string
  reason: string
  details: string | null
  status: string
  created_at: string
}

type Person = { id: string; display_name: string; email: string; account_status: string }
type ListingRow = {
  id: string
  title: string
  description: string
  price: number
  status: string
  seller_id: string
}
type Evidence = { message_id: string | null; sender_id: string; body: string; sent_at: string }

export default function ReportDetail({ report, onDone }: { report: Report; onDone: () => void }) {
  const [listing, setListing] = useState<ListingRow | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [evidence, setEvidence] = useState<Evidence[]>([])
  const [reasonText, setReasonText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isOpen = report.status === 'open'

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      let ids: string[] = []
      if (report.target_type === 'listing') {
        const { data } = await supabase
          .from('listings')
          .select('id, title, description, price, status, seller_id')
          .eq('id', report.target_id)
          .maybeSingle()
        if (cancelled) return
        const row = data as ListingRow | null
        setListing(row)
        if (row) ids = [row.seller_id]
      } else if (report.target_type === 'user') {
        ids = [report.target_id]
      } else {
        const { data } = await supabase
          .from('report_evidence')
          .select('message_id, sender_id, body, sent_at')
          .eq('report_id', report.id)
          .order('sent_at', { ascending: true })
        if (cancelled) return
        const rows = (data ?? []) as Evidence[]
        setEvidence(rows)
        ids = [...new Set(rows.map((r) => r.sender_id))]
      }
      if (ids.length) {
        const { data } = await supabase
          .from('profiles')
          .select('id, display_name, email, account_status')
          .in('id', ids)
        if (!cancelled) setPeople((data ?? []) as Person[])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [report])

  const nameOf = (id: string) => {
    const p = people.find((x) => x.id === id)
    return p ? `${p.display_name} (${p.email})` : 'Unknown user'
  }

  const check = (res: { error: unknown }) => {
    if (res.error) throw res.error
  }

  const act = async (fn: () => Promise<void>) => {
    const reason = reasonText.trim()
    if (reason.length < 3) {
      setError('Enter a reason of at least 3 characters')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await fn()
      onDone()
    } catch (e) {
      setError(errMessage(e))
      setBusy(false)
    }
  }

  const reason = reasonText.trim()

  const dismiss = () =>
    act(async () =>
      check(
        await supabase.rpc('admin_resolve_report', {
          p_report_id: report.id,
          p_status: 'dismissed',
          p_reason: reason,
        })
      )
    )

  const moderate = (action: 'hide' | 'remove' | 'restore') =>
    act(async () =>
      check(
        await supabase.rpc('admin_moderate_listing', {
          p_listing_id: report.target_id,
          p_action: action,
          p_reason: reason,
          p_report_id: report.id,
        })
      )
    )

  const suspend = (userId: string) =>
    act(async () => {
      check(
        await supabase.rpc('admin_set_user_status', {
          p_user_id: userId,
          p_status: 'suspended',
          p_reason: reason,
        })
      )
      check(
        await supabase.rpc('admin_resolve_report', {
          p_report_id: report.id,
          p_status: 'actioned',
          p_reason: reason,
        })
      )
    })

  const canRestore = !!listing && (listing.status === 'hidden' || listing.status === 'removed')
  const canHide = !!listing && (listing.status === 'active' || listing.status === 'sold')
  const suspendable = people.filter((p) => p.account_status === 'active')

  return (
    <div className="space-y-3 border-t pt-3 text-sm">
      {report.details && <p className="rounded bg-gray-50 p-2">Reporter note: {report.details}</p>}

      {report.target_type === 'listing' &&
        (listing ? (
          <div className="space-y-1">
            <Link to={`/products/${listing.id}`} className="font-medium text-blue-700">
              {listing.title}
            </Link>
            <p>
              Status: {listing.status} · Price: {listing.price}
            </p>
            <p className="whitespace-pre-wrap text-gray-700">{listing.description}</p>
            <p>Seller: {nameOf(listing.seller_id)}</p>
          </div>
        ) : (
          <p>Listing not found.</p>
        ))}

      {report.target_type === 'user' && <p>User: {people[0] ? nameOf(people[0].id) : 'Unknown'}</p>}

      {(report.target_type === 'conversation' || report.target_type === 'message') && (
        <div className="max-h-64 space-y-1 overflow-y-auto rounded border p-2">
          {evidence.length === 0 && <p>No saved messages.</p>}
          {evidence.map((m, i) => (
            <p key={m.message_id ?? i} className={m.message_id === report.target_id ? 'bg-yellow-100' : ''}>
              <span className="font-medium">{nameOf(m.sender_id)}:</span> {m.body}{' '}
              <span className="text-xs text-gray-500">
                {new Date(m.sent_at).toLocaleString('en-IN')}
              </span>
            </p>
          ))}
        </div>
      )}

      {(isOpen || canRestore) && (
        <div className="space-y-2">
          <input
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Reason for your action (required, saved in the audit log)"
            className="w-full rounded border px-2 py-1"
          />
          {error && <p className="rounded bg-red-100 p-2 text-red-800">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {isOpen && (
              <button disabled={busy} onClick={dismiss} className="rounded border px-3 py-1 disabled:opacity-50">
                Dismiss report
              </button>
            )}
            {isOpen && canHide && (
              <>
                <button disabled={busy} onClick={() => moderate('hide')} className="rounded border px-3 py-1 disabled:opacity-50">
                  Hide listing
                </button>
                <button disabled={busy} onClick={() => moderate('remove')} className="rounded border border-red-300 px-3 py-1 text-red-700 disabled:opacity-50">
                  Remove listing
                </button>
              </>
            )}
            {canRestore && (
              <button disabled={busy} onClick={() => moderate('restore')} className="rounded border px-3 py-1 disabled:opacity-50">
                Restore listing
              </button>
            )}
            {isOpen &&
              suspendable.map((p) => (
                <button
                  key={p.id}
                  disabled={busy}
                  onClick={() => suspend(p.id)}
                  className="rounded border border-red-300 px-3 py-1 text-red-700 disabled:opacity-50"
                >
                  Suspend {p.display_name}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}
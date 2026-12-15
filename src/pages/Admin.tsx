import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../features/auth/AuthContext'
import { supabase } from '../lib/supabase'
import { errMessage } from '../lib/format'
import ReportDetail, { type Report } from '../features/admin/ReportDetail'

type Tab = 'open' | 'resolved' | 'suspended' | 'log'
type Suspended = { id: string; display_name: string; email: string }
type LogRow = {
  id: string
  admin_id: string
  target_type: string
  target_id: string
  action: string
  reason: string
  created_at: string
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'open', label: 'Open reports' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'suspended', label: 'Suspended users' },
  { key: 'log', label: 'Audit log' },
]

export default function Admin() {
  const { profile, loading } = useAuth()
  const [tab, setTab] = useState<Tab>('open')
  const [reports, setReports] = useState<Report[]>([])
  const [suspended, setSuspended] = useState<Suspended[]>([])
  const [log, setLog] = useState<LogRow[]>([])
  const [adminNames, setAdminNames] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    setError(null)
    setSelected(null)

    if (tab === 'open' || tab === 'resolved') {
      const base = supabase
        .from('reports')
        .select('id, target_type, target_id, reason, details, status, created_at')
      const { data, error } = await (tab === 'open'
        ? base.eq('status', 'open').order('created_at', { ascending: true })
        : base.neq('status', 'open').order('created_at', { ascending: false })
      ).limit(50)
      if (error) setError(errMessage(error))
      else setReports((data ?? []) as Report[])
    } else if (tab === 'suspended') {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, email')
        .eq('account_status', 'suspended')
      if (error) setError(errMessage(error))
      else setSuspended((data ?? []) as Suspended[])
    } else {
      const { data, error } = await supabase
        .from('moderation_actions')
        .select('id, admin_id, target_type, target_id, action, reason, created_at')
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) {
        setError(errMessage(error))
      } else {
        const rows = (data ?? []) as LogRow[]
        setLog(rows)
        const ids = [...new Set(rows.map((r) => r.admin_id))]
        if (ids.length) {
          const { data: names } = await supabase.from('profiles').select('id, display_name').in('id', ids)
          const map: Record<string, string> = {}
          ;((names ?? []) as { id: string; display_name: string }[]).forEach((n) => {
            map[n.id] = n.display_name
          })
          setAdminNames(map)
        }
      }
    }
    setBusy(false)
  }, [tab])

  useEffect(() => {
    void load()
  }, [load])

  const reactivate = async (u: Suspended) => {
    const reason = window.prompt(`Why are you reactivating ${u.display_name}?`)
    if (!reason || reason.trim().length < 3) return
    const { error } = await supabase.rpc('admin_set_user_status', {
      p_user_id: u.id,
      p_status: 'active',
      p_reason: reason.trim(),
    })
    if (error) setError(errMessage(error))
    else void load()
  }

  if (loading) return <p>Loading...</p>
  if (profile?.role !== 'admin') return <p>You do not have access to this page.</p>

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Admin</h1>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded border px-3 py-1.5 text-sm ${tab === t.key ? 'bg-gray-900 text-white' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="rounded bg-red-100 p-3 text-red-800">{error}</p>}
      {busy && <p className="text-sm">Loading...</p>}

      {(tab === 'open' || tab === 'resolved') && (
        <div className="space-y-2">
          {!busy && reports.length === 0 && (
            <p className="py-8 text-center text-gray-500">
              {tab === 'open' ? 'No open reports.' : 'No resolved reports yet.'}
            </p>
          )}
          {reports.map((r) => (
            <div key={r.id} className="rounded border p-3">
              <button
                onClick={() => setSelected(selected === r.id ? null : r.id)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <span className="font-medium">
                  {r.target_type} · {r.reason.replace('_', ' ')}
                </span>
                <span className="text-xs text-gray-500">
                  {r.status} · {new Date(r.created_at).toLocaleString('en-IN')}
                </span>
              </button>
              {selected === r.id && <ReportDetail report={r} onDone={() => void load()} />}
            </div>
          ))}
        </div>
      )}

      {tab === 'suspended' && (
        <div className="space-y-2">
          {!busy && suspended.length === 0 && (
            <p className="py-8 text-center text-gray-500">No suspended users.</p>
          )}
          {suspended.map((u) => (
            <div key={u.id} className="flex items-center justify-between rounded border p-3">
              <span>
                {u.display_name} ({u.email})
              </span>
              <button onClick={() => reactivate(u)} className="rounded border px-3 py-1 text-sm">
                Reactivate
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'log' && (
        <div className="space-y-2">
          {!busy && log.length === 0 && <p className="py-8 text-center text-gray-500">No actions yet.</p>}
          {log.map((l) => (
            <div key={l.id} className="rounded border p-3 text-sm">
              <p>
                <span className="font-medium">{adminNames[l.admin_id] ?? 'Admin'}</span>: {l.action} ({l.target_type})
              </p>
              <p className="text-gray-700">{l.reason}</p>
              <p className="text-xs text-gray-500">{new Date(l.created_at).toLocaleString('en-IN')}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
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

  if (loading) return <p className="py-10 text-center text-sm" style={{ color: 'var(--ink2)' }}>Loading...</p>
  if (profile?.role !== 'admin') return <p className="py-10 text-center font-semibold">You do not have access to this page.</p>

  return (
    <div className="mx-auto max-w-4xl space-y-5 pt-2">
      <h1 className="font-display text-3xl font-extrabold">Admin</h1>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = tab === t.key
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className="h-9 rounded-full border px-4 text-sm font-semibold transition-colors"
              style={
                active
                  ? { backgroundColor: 'var(--ink)', color: 'var(--bg)', borderColor: 'var(--ink)' }
                  : { backgroundColor: 'var(--card)', color: 'var(--ink)', borderColor: 'var(--line)' }
              }
            >
              {t.label}
            </button>
          )
        })}
      </div>

      {error && <p className="alert-error">{error}</p>}
      {busy && <p className="text-sm" style={{ color: 'var(--ink2)' }}>Loading...</p>}

      {(tab === 'open' || tab === 'resolved') && (
        <div className="space-y-2.5">
          {!busy && reports.length === 0 && (
            <p className="surface-card py-10 text-center text-sm" style={{ color: 'var(--ink2)' }}>
              {tab === 'open' ? 'No open reports.' : 'No resolved reports yet.'}
            </p>
          )}
          {reports.map((r) => (
            <div key={r.id} className="surface-card p-4">
              <button
                onClick={() => setSelected(selected === r.id ? null : r.id)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <span className="font-bold">
                  {r.target_type} · {r.reason.replace('_', ' ')}
                </span>
                <span className="text-xs" style={{ color: 'var(--ink2)' }}>
                  {r.status} · {new Date(r.created_at).toLocaleString('en-IN')}
                </span>
              </button>
              {selected === r.id && <ReportDetail report={r} onDone={() => void load()} />}
            </div>
          ))}
        </div>
      )}

      {tab === 'suspended' && (
        <div className="space-y-2.5">
          {!busy && suspended.length === 0 && (
            <p className="surface-card py-10 text-center text-sm" style={{ color: 'var(--ink2)' }}>
              No suspended users.
            </p>
          )}
          {suspended.map((u) => (
            <div key={u.id} className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
              <span className="font-medium">
                {u.display_name} ({u.email})
              </span>
              <button onClick={() => reactivate(u)} className="btn-ghost h-9 px-3.5 text-xs">
                Reactivate
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'log' && (
        <div className="space-y-2.5">
          {!busy && log.length === 0 && (
            <p className="surface-card py-10 text-center text-sm" style={{ color: 'var(--ink2)' }}>
              No actions yet.
            </p>
          )}
          {log.map((l) => (
            <div key={l.id} className="surface-card space-y-1 p-4 text-sm">
              <p>
                <span className="font-bold">{adminNames[l.admin_id] ?? 'Admin'}</span>: {l.action} ({l.target_type})
              </p>
              <p style={{ color: 'var(--ink2)' }}>{l.reason}</p>
              <p className="text-xs" style={{ color: 'var(--ink2)' }}>
                {new Date(l.created_at).toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { errMessage } from '../lib/format'

export default function Account() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [nameBusy, setNameBusy] = useState(false)
  const [nameMsg, setNameMsg] = useState<string | null>(null)
  const [confirmText, setConfirmText] = useState('')
  const [delBusy, setDelBusy] = useState(false)
  const [delError, setDelError] = useState<string | null>(null)

  const saveName = async () => {
    setNameBusy(true)
    setNameMsg(null)
    const { error } = await supabase.rpc('confirm_display_name', { p_name: name })
    if (error) {
      setNameMsg(errMessage(error))
      setNameBusy(false)
    } else {
      window.location.reload()
    }
  }

  const deleteAccount = async () => {
    setDelBusy(true)
    setDelError(null)
    const { data, error } = await supabase.rpc('delete_my_account')
    if (error) {
      setDelError(errMessage(error))
      setDelBusy(false)
      return
    }
    const paths = (data ?? []) as string[]
    if (paths.length) await supabase.storage.from('listing-photos').remove(paths)
    window.alert('Your account has been deleted.')
    await signOut()
    navigate('/')
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 pt-2">
      <div className="flex items-center gap-3.5">
        <span
          className="font-display grid size-14 place-items-center rounded-full text-2xl font-extrabold"
          style={{ backgroundColor: '#ffe9a8', color: '#0e1330' }}
        >
          {(profile?.display_name?.[0] || 'S').toUpperCase()}
        </span>
        <div>
          <h1 className="font-display text-3xl font-extrabold">Account</h1>
          <p className="text-sm" style={{ color: 'var(--ink2)' }}>
            {profile?.display_name}
          </p>
        </div>
      </div>

      <section className="surface-card space-y-3 p-5">
        <h2 className="font-display text-xl font-bold">Display name</h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
          className="field-input"
        />
        {nameMsg && <p className="alert-error">{nameMsg}</p>}
        <button
          onClick={saveName}
          disabled={nameBusy || name.trim().length < 2 || name.trim() === profile?.display_name}
          className="btn-primary h-10 px-5 text-sm"
        >
          {nameBusy ? 'Saving...' : 'Save name'}
        </button>
      </section>

      <section
        className="space-y-3 rounded-2xl border p-5"
        style={{
          borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)',
          backgroundColor: 'var(--card)',
        }}
      >
        <h2 className="font-display text-xl font-bold" style={{ color: 'var(--danger-ink)' }}>
          Delete my account
        </h2>
        <p className="text-sm" style={{ color: 'var(--ink2)' }}>
          This removes your listings and photos, closes your chats and erases your name and email from our
          records. Messages you already sent stay visible to the other person as &quot;Deleted user&quot;. It cannot be
          undone.
        </p>
        <p className="text-sm font-semibold">Type DELETE to confirm.</p>
        <input
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="DELETE"
          className="field-input"
        />
        {delError && <p className="alert-error">{delError}</p>}
        <button
          onClick={deleteAccount}
          disabled={delBusy || confirmText !== 'DELETE'}
          className="h-10 rounded-xl bg-red-600 px-5 text-sm font-bold text-white transition-opacity hover:bg-red-700 disabled:opacity-50"
        >
          {delBusy ? 'Deleting...' : 'Delete my account'}
        </button>
      </section>
    </div>
  )
}

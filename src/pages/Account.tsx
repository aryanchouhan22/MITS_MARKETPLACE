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
    <div className="mx-auto max-w-lg space-y-8">
      <h1 className="text-2xl font-bold">Account</h1>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Display name</h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
          className="w-full rounded border px-3 py-2"
        />
        {nameMsg && <p className="rounded bg-red-100 p-2 text-red-800">{nameMsg}</p>}
        <button
          onClick={saveName}
          disabled={nameBusy || name.trim().length < 2 || name.trim() === profile?.display_name}
          className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {nameBusy ? 'Saving...' : 'Save name'}
        </button>
      </section>

      <section className="space-y-2 rounded border border-red-300 p-4">
        <h2 className="text-lg font-semibold text-red-700">Delete my account</h2>
        <p className="text-sm">
          This removes your listings and photos, closes your chats and erases your name and email from our
          records. Messages you already sent stay visible to the other person as "Deleted user". It cannot be
          undone.
        </p>
        <p className="text-sm">Type DELETE to confirm.</p>
        <input
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          className="w-full rounded border px-3 py-2"
        />
        {delError && <p className="rounded bg-red-100 p-2 text-red-800">{delError}</p>}
        <button
          onClick={deleteAccount}
          disabled={delBusy || confirmText !== 'DELETE'}
          className="rounded bg-red-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {delBusy ? 'Deleting...' : 'Delete my account'}
        </button>
      </section>
    </div>
  )
}
import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function NameSetup() {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    setError(null)
    const { error } = await supabase.rpc('confirm_display_name', { p_name: name })
    if (error) {
      setError(error.message)
      setSaving(false)
    } else {
      window.location.reload()
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <h2 className="text-xl font-semibold">Choose your display name</h2>
      <p className="text-sm opacity-80">
        Other students will see this name on your listings and chats. Use your name only, with no
        enrollment number or email.
      </p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={50}
        placeholder="e.g. Aryan C."
        className="w-full rounded border px-3 py-2 text-black"
      />
      {error && <p className="rounded bg-red-100 p-2 text-red-800">{error}</p>}
      <button
        onClick={save}
        disabled={saving || name.trim().length < 2}
        className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save name'}
      </button>
    </div>
  )
}
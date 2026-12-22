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
    <div className="surface-card mx-auto mt-10 max-w-md space-y-4 p-6">
      <h2 className="font-display text-2xl font-extrabold">Choose your display name</h2>
      <p className="text-sm" style={{ color: 'var(--ink2)' }}>
        Other students will see this name on your listings and chats. Use your name only, with no
        enrollment number or email.
      </p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={50}
        placeholder="e.g. Aryan C."
        className="field-input"
      />
      {error && <p className="alert-error">{error}</p>}
      <button
        onClick={save}
        disabled={saving || name.trim().length < 2}
        className="btn-primary h-11 w-full text-sm"
      >
        {saving ? 'Saving...' : 'Save name'}
      </button>
    </div>
  )
}

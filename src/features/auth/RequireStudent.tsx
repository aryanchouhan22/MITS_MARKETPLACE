import type { ReactNode } from 'react'
import { useAuth } from './AuthContext'
import NameSetup from './NameSetup'

export default function RequireStudent({ children }: { children: ReactNode }) {
  const { session, profile, eligible, loading, signInWithGoogle, signOut } = useAuth()

  if (loading) return <p>Loading...</p>

  if (!session) {
    return (
      <div className="space-y-3">
        <p>Sign in with your MITS Google account to continue.</p>
        <button onClick={signInWithGoogle} className="rounded bg-blue-600 px-4 py-2 text-white">
          Continue with Google
        </button>
      </div>
    )
  }

  if (!eligible) {
    return (
      <div className="space-y-3">
        <p>This account cannot use student features. Contact the marketplace team if you think this is a mistake.</p>
        <button onClick={signOut} className="rounded border px-4 py-2">
          Sign out
        </button>
      </div>
    )
  }

  if (profile && !profile.name_confirmed) return <NameSetup />

  return <>{children}</>
}
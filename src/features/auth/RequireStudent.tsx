import type { ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from './AuthContext'
import NameSetup from './NameSetup'

export default function RequireStudent({ children }: { children: ReactNode }) {
  const { session, profile, eligible, loading, signInWithGoogle, signOut } = useAuth()

  if (loading) {
    return (
      <p className="py-12 text-center text-sm" style={{ color: 'var(--ink2)' }}>
        Loading...
      </p>
    )
  }

  if (!session) {
    return (
      <div className="surface-card mx-auto mt-10 max-w-md space-y-4 p-6 text-center">
        <span
          className="mx-auto grid size-12 place-items-center rounded-2xl"
          style={{ backgroundColor: 'var(--cobalt-l)', color: 'var(--cobalt)' }}
        >
          <ShieldCheck className="size-6" />
        </span>
        <h2 className="font-display text-2xl font-extrabold">MITS students only</h2>
        <p className="text-sm" style={{ color: 'var(--ink2)' }}>
          Sign in with your MITS Google account to sell items, chat with students, or manage your listings.
        </p>
        <button onClick={signInWithGoogle} className="btn-primary h-11 w-full text-sm">
          Continue with Google
        </button>
      </div>
    )
  }

  if (!eligible) {
    return (
      <div className="surface-card mx-auto mt-10 max-w-md space-y-4 p-6 text-center">
        <h2 className="font-display text-xl font-extrabold">Access restricted</h2>
        <p className="text-sm" style={{ color: 'var(--ink2)' }}>
          This account cannot use student features. Contact the marketplace team if you think this is a mistake.
        </p>
        <button onClick={signOut} className="btn-ghost h-10 px-5 text-sm">
          Sign out
        </button>
      </div>
    )
  }

  if (profile && !profile.name_confirmed) return <NameSetup />

  return <>{children}</>
}

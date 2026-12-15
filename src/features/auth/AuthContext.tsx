import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

type Profile = { display_name: string; role: string; account_status: string; name_confirmed: boolean }

type AuthState = {
  session: Session | null
  profile: Profile | null
  eligible: boolean
  loading: boolean
  authError: string | null
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

function readUrlError(): string | null {
  const params = new URLSearchParams(
    window.location.hash.replace(/^#/, '') + '&' + window.location.search.replace(/^\?/, '')
  )
  return params.get('error_description')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [eligible, setEligible] = useState(false)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(() => readUrlError())
  useEffect(() => {
  if (authError) window.history.replaceState({}, '', window.location.pathname)
}, [authError])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) {
      setProfile(null)
      setEligible(false)
      return
    }
    let cancelled = false
    setLoading(true)
    ;(async () => {
      const [profileRes, eligibleRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('display_name, role, account_status, name_confirmed')
          .eq('id', session.user.id)
          .maybeSingle(),
        supabase.rpc('is_eligible'),
      ])
      if (cancelled) return
      setProfile(profileRes.data ?? null)
      setEligible(eligibleRes.data === true)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [session?.user.id])

  const signInWithGoogle = async () => {
    setAuthError(null)
    // "hd" only hints Google to show college accounts; the real check is on the server.
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        queryParams: { hd: 'mitsgwl.ac.in', prompt: 'select_account' },
      },
    })
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{ session, profile, eligible, loading, authError, signInWithGoogle, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
import { AuthProvider, useAuth } from './features/auth/AuthContext'

function Home() {
  const { session, profile, eligible, loading, authError, signInWithGoogle, signOut } = useAuth()

  return (
    <div className="mx-auto max-w-md p-8">
      <h1 className="text-2xl font-bold">MITS Marketplace</h1>

      {authError && (
        <p className="mt-4 rounded bg-red-100 p-3 text-red-800">{authError}</p>
      )}

      {loading ? (
        <p className="mt-4">Loading...</p>
      ) : !session ? (
        <button
          onClick={signInWithGoogle}
          className="mt-4 rounded bg-blue-600 px-4 py-2 text-white"
        >
          Continue with Google
        </button>
      ) : (
        <div className="mt-4 space-y-2">
          <p>Signed in as {profile?.display_name ?? 'unknown'}</p>
          <p>Eligible student: {eligible ? 'Yes' : 'No'}</p>
          <p>Role: {profile?.role ?? 'none'}</p>
          <button onClick={signOut} className="rounded border px-4 py-2">
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Home />
    </AuthProvider>
  )
}
import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { useChat } from '../features/chat/ChatContext'

export default function Layout() {
  const { session, profile, loading, authError, signInWithGoogle, signOut } = useAuth()
  const { unreadTotal } = useChat()

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 p-4">
          <Link to="/" className="text-xl font-bold">
            MITS Marketplace
          </Link>
          <nav className="flex items-center gap-3 text-sm">
            <Link to="/sell" className="rounded bg-blue-600 px-3 py-1.5 text-white">
              Sell
            </Link>
            {!loading &&
              (session ? (
                <>
                  <Link to="/inbox" className="rounded border px-3 py-1.5">
                    Inbox
                    {unreadTotal > 0 && (
                      <span className="ml-1 rounded-full bg-blue-600 px-1.5 text-xs text-white">
                        {unreadTotal}
                      </span>
                    )}
                  </Link>
                  <Link to="/my-listings" className="rounded border px-3 py-1.5">
                    My listings
                  </Link>
                  <span className="hidden sm:inline">{profile?.display_name}</span>
                  <button onClick={signOut} className="rounded border px-3 py-1.5">
                    Sign out
                  </button>
                </>
              ) : (
                <button onClick={signInWithGoogle} className="rounded border px-3 py-1.5">
                  Sign in
                </button>
              ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4">
        {authError && <p className="mb-4 rounded bg-red-100 p-3 text-red-800">{authError}</p>}
        <Outlet />
      </main>
    </div>
  )
}
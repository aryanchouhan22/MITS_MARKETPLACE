import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { useChat } from '../features/chat/ChatContext'
import { useEffect } from 'react'

export default function Layout() {
  const { session, profile, loading, authError, signInWithGoogle, signOut } = useAuth()
  const { unreadTotal } = useChat()
useEffect(() => {
  document.title = unreadTotal > 0 ? `(${unreadTotal}) MITS Marketplace` : 'MITS Marketplace'
}, [unreadTotal])

  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-900">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 p-4">
          <Link to="/" className="text-xl font-bold">
            MITS Marketplace
          </Link>
          <nav className="flex flex-wrap items-center gap-2 text-sm">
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
                  {profile?.role === 'admin' && (
                    <Link to="/admin" className="rounded border px-3 py-1.5">
                      Admin
                    </Link>
                  )}
                  <Link to="/account" className="hidden underline sm:inline">
                     {profile?.display_name}
                  </Link>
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
      <main className="mx-auto w-full max-w-5xl flex-1 p-4">
        {authError && <p className="mb-4 rounded bg-red-100 p-3 text-red-800">{authError}</p>}
        <Outlet />
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl gap-4 p-4 text-sm text-gray-600">
          <Link to="/about">About and safety</Link>
          <Link to="/privacy">Privacy</Link>
        </div>
      </footer>
    </div>
  )
}
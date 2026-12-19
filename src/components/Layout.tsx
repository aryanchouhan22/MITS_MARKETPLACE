import { Suspense, useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { useChat } from '../features/chat/ChatContext'
import { useI18n } from '../lib/i18n'
import ErrorBoundary from './ErrorBoundary'

export default function Layout() {
  const { session, profile, loading, authError, signInWithGoogle, signOut } = useAuth()
  const { unreadTotal } = useChat()
  const { lang, setLang, t } = useI18n()
  const location = useLocation()

  useEffect(() => {
    document.title = unreadTotal > 0 ? `(${unreadTotal}) MITS Marketplace` : 'MITS Marketplace'
  }, [unreadTotal])

  const pill = 'rounded-full border border-gray-200 bg-white px-3.5 py-1.5 hover:bg-gray-50'

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-gray-900">
      <header className="sticky top-0 z-40 border-b border-gray-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <span className="grid size-8 place-items-center rounded-xl bg-indigo-600 text-sm text-white">M</span>
            MITS Marketplace
          </Link>
          <nav className="flex flex-wrap items-center gap-2 text-sm">
            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className={pill}
              aria-label="Change language"
            >
              {lang === 'en' ? 'हिन्दी' : 'English'}
            </button>
            <Link to="/sell" className="rounded-full bg-indigo-600 px-4 py-1.5 font-medium text-white hover:bg-indigo-700">
              {t('sell')}
            </Link>
            {!loading &&
              (session ? (
                <>
                  <Link to="/inbox" className={pill}>
                    {t('inbox')}
                    {unreadTotal > 0 && (
                      <span className="ml-1 rounded-full bg-indigo-600 px-1.5 text-xs text-white">{unreadTotal}</span>
                    )}
                  </Link>
                  <Link to="/my-listings" className={pill}>
                    {t('mine')}
                  </Link>
                  {profile?.role === 'admin' && (
                    <Link to="/admin" className={pill}>
                      {t('admin')}
                    </Link>
                  )}
                  <Link to="/account" className="hidden underline sm:inline">
                    {profile?.display_name}
                  </Link>
                  <button onClick={signOut} className={pill}>
                    {t('signOut')}
                  </button>
                </>
              ) : (
                <button onClick={signInWithGoogle} className={pill}>
                  {t('signIn')}
                </button>
              ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 p-4">
        {authError && <p className="mb-4 rounded-xl bg-red-100 p-3 text-red-800">{authError}</p>}
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<p>{t('loading')}</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      <footer className="border-t bg-white">
        <div className="mx-auto flex max-w-6xl gap-4 p-4 text-sm text-gray-600">
          <Link to="/about">{t('about')}</Link>
          <Link to="/privacy">{t('privacy')}</Link>
        </div>
      </footer>
    </div>
  )
}
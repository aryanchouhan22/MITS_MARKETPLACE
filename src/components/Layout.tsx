import { Suspense, useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Compass, MessageCircle, Moon, Package, Plus, Sun, User } from 'lucide-react'
import { useAuth } from '../features/auth/AuthContext'
import { useChat } from '../features/chat/ChatContext'
import { useI18n } from '../lib/i18n'
import { useTheme } from '../lib/theme'
import ErrorBoundary from './ErrorBoundary'

function BrandLogo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <path d="M9 3h20a1 1 0 0 1 1 1v24a1 1 0 0 1-1 1H9L2 16 9 3Z" fill="#2b3fe0" />
      <circle cx="9.5" cy="16" r="2.2" fill="var(--bg)" />
      <path d="M16 11h8M16 16h8M16 21h5" stroke="#ffd93d" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

export default function Layout() {
  const { session, profile, loading, authError, signInWithGoogle, signOut } = useAuth()
  const { unreadTotal } = useChat()
  const { lang, setLang, t } = useI18n()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()

  useEffect(() => {
    document.title = unreadTotal > 0 ? `(${unreadTotal}) MITS Market` : 'MITS Market'
  }, [unreadTotal])

  const isBrowse = location.pathname === '/' || location.pathname.startsWith('/products/')
  const isMessages = location.pathname === '/inbox' || location.pathname.startsWith('/chat/')
  const isMine = location.pathname === '/my-listings' || location.pathname.startsWith('/edit/')
  const isAdmin = location.pathname === '/admin'

  const navLinkClass = (active: boolean) =>
    `relative rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
      active ? '' : 'hover:opacity-80'
    }`

  return (
    <div className="flex min-h-screen flex-col" style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}>
      {/* Sticky header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg) 88%, transparent)',
          borderColor: 'var(--line)',
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
          <Link to="/" className="font-display flex items-center gap-2 whitespace-nowrap text-xl font-extrabold">
            <BrandLogo />
            <span>MITS Market</span>
          </Link>

          {/* Desktop nav */}
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Main">
            <Link
              to="/"
              className={navLinkClass(isBrowse)}
              style={{ color: isBrowse ? 'var(--cobalt)' : 'var(--ink2)' }}
            >
              {t('browse')}
            </Link>
            {session && (
              <>
                <Link
                  to="/inbox"
                  className={`${navLinkClass(isMessages)} flex items-center gap-1.5`}
                  style={{ color: isMessages ? 'var(--cobalt)' : 'var(--ink2)' }}
                >
                  {t('messages')}
                  {unreadTotal > 0 && (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none"
                      style={{ backgroundColor: 'var(--cobalt)', color: 'var(--cobalt-ink)' }}
                    >
                      {unreadTotal}
                    </span>
                  )}
                </Link>
                <Link
                  to="/my-listings"
                  className={navLinkClass(isMine)}
                  style={{ color: isMine ? 'var(--cobalt)' : 'var(--ink2)' }}
                >
                  {t('mine')}
                </Link>
                {profile?.role === 'admin' && (
                  <Link
                    to="/admin"
                    className={navLinkClass(isAdmin)}
                    style={{ color: isAdmin ? 'var(--cobalt)' : 'var(--ink2)' }}
                  >
                    {t('admin')}
                  </Link>
                )}
              </>
            )}
          </nav>

          <span className="flex-1" />

          {/* Utility toggles */}
          <button
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="btn-ghost h-9 px-2.5 text-xs font-bold"
            aria-label="Change language"
            title="Switch language"
          >
            {lang === 'en' ? 'हिन्दी' : 'EN'}
          </button>

          <button
            onClick={toggleTheme}
            className="btn-ghost grid size-9 place-items-center"
            aria-label="Toggle dark mode"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          {/* Desktop Auth & CTA */}
          {!loading &&
            (session ? (
              <div className="hidden items-center gap-2 md:flex">
                <Link
                  to="/account"
                  className="btn-ghost h-9 px-2.5 text-xs font-semibold"
                  title={profile?.display_name || t('account')}
                >
                  <span
                    className="grid size-6 place-items-center rounded-full font-display text-xs font-extrabold"
                    style={{ backgroundColor: '#ffe9a8', color: '#0e1330' }}
                  >
                    {(profile?.display_name?.[0] || 'S').toUpperCase()}
                  </span>
                  <span className="max-w-[90px] truncate">{profile?.display_name || t('account')}</span>
                </Link>
                <button onClick={signOut} className="btn-ghost h-9 px-3 text-xs font-semibold">
                  {t('signOut')}
                </button>
              </div>
            ) : (
              <button onClick={signInWithGoogle} className="btn-ghost hidden h-9 px-3.5 text-sm md:inline-flex">
                {t('signIn')}
              </button>
            ))}

          <Link to="/sell" className="btn-marker hidden h-10 px-4 text-sm md:inline-flex">
            {t('sellCta')}
          </Link>

          {/* Mobile Sign in button when logged out */}
          {!loading && !session && (
            <button onClick={signInWithGoogle} className="btn-primary h-9 px-3 text-xs md:hidden">
              {t('signIn')}
            </button>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 md:pb-12">
        {authError && <p className="alert-error mb-4">{authError}</p>}
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<p className="py-12 text-center text-sm" style={{ color: 'var(--ink2)' }}>{t('loading')}</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* Footer */}
      <footer className="mb-16 border-t md:mb-0" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--card)' }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-sm" style={{ color: 'var(--ink2)' }}>
          <div className="flex items-center gap-5">
            <Link to="/about" className="font-medium hover:underline">
              {t('about')}
            </Link>
            <Link to="/privacy" className="font-medium hover:underline">
              {t('privacy')}
            </Link>
            {session && (
              <button onClick={signOut} className="font-medium hover:underline md:hidden">
                {t('signOut')}
              </button>
            )}
          </div>
          <p className="text-xs">MITS Market · Made for MITS students</p>
        </div>
      </footer>

      {/* Mobile bottom navigation bar (from design demo) */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex items-end justify-around border-t px-2 pb-[calc(6px+env(safe-area-inset-bottom,0px))] pt-1.5 md:hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <Link
          to="/"
          className="flex flex-1 flex-col items-center gap-0.5 text-[11px] font-semibold"
          style={{ color: isBrowse ? 'var(--cobalt)' : 'var(--ink2)' }}
        >
          <Compass className="size-5" />
          <span>{t('browse')}</span>
        </Link>

        <Link
          to="/my-listings"
          className="flex flex-1 flex-col items-center gap-0.5 text-[11px] font-semibold"
          style={{ color: isMine ? 'var(--cobalt)' : 'var(--ink2)' }}
        >
          <Package className="size-5" />
          <span>{t('mine').split(' ')[0]}</span>
        </Link>

        <Link to="/sell" aria-label={t('sell')} className="flex flex-1 flex-col items-center gap-0.5 text-[11px] font-semibold" style={{ color: 'var(--ink2)' }}>
          <span
            className="-mt-6 grid size-12 place-items-center rounded-full shadow-md"
            style={{
              backgroundColor: 'var(--marker)',
              color: '#0e1330',
              boxShadow: '0 0 0 4px var(--card), 0 6px 14px rgba(14,19,48,0.2)',
            }}
          >
            <Plus className="size-6 stroke-[2.6]" />
          </span>
          <span>{t('sell')}</span>
        </Link>

        <Link
          to="/inbox"
          className="relative flex flex-1 flex-col items-center gap-0.5 text-[11px] font-semibold"
          style={{ color: isMessages ? 'var(--cobalt)' : 'var(--ink2)' }}
        >
          <span className="relative">
            <MessageCircle className="size-5" />
            {unreadTotal > 0 && (
              <span
                className="absolute -right-2 -top-1 rounded-full px-1 text-[10px] font-bold leading-tight"
                style={{ backgroundColor: 'var(--cobalt)', color: 'var(--cobalt-ink)' }}
              >
                {unreadTotal}
              </span>
            )}
          </span>
          <span>{t('messages')}</span>
        </Link>

        <Link
          to="/account"
          className="flex flex-1 flex-col items-center gap-0.5 text-[11px] font-semibold"
          style={{ color: location.pathname === '/account' ? 'var(--cobalt)' : 'var(--ink2)' }}
        >
          <User className="size-5" />
          <span>{t('account')}</span>
        </Link>
      </nav>
    </div>
  )
}

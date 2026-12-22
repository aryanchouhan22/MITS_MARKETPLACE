import { useEffect, useState } from 'react'
import {
  Armchair,
  BedDouble,
  Bike,
  BookOpen,
  Flag,
  Laptop,
  MapPin,
  MessageCircle,
  Package,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { errMessage } from '../lib/format'
import { useI18n } from '../lib/i18n'
import ListingCardView from '../components/ListingCardView'
import type { Category, ListingCard } from '../types'

const PAGE = 12
type SortBy = 'new' | 'low' | 'high'

const ICONS: Record<string, typeof Package> = {
  Books: BookOpen,
  Electronics: Laptop,
  Furniture: Armchair,
  Cycles: Bike,
  'Hostel Essentials': BedDouble,
  Others: Package,
}

export default function Home() {
  const { t, cat } = useI18n()
  const [categories, setCategories] = useState<Category[]>([])
  const [items, setItems] = useState<ListingCard[]>([])
  const [category, setCategory] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('new')
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [liveCount, setLiveCount] = useState<number | null>(null)

  useEffect(() => {
    supabase
      .from('categories')
      .select('id, name')
      .order('id')
      .then(({ data }) => setCategories((data ?? []) as Category[]))
    supabase
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'active')
      .then(({ count }) => setLiveCount(count ?? 0))
  }, [])

  // Debounced live search
  useEffect(() => {
    const timer = setTimeout(() => {
      const cleaned = searchText.replace(/[%_\\]/g, ' ').trim()
      if (cleaned !== query) {
        setPage(0)
        setQuery(cleaned)
      }
    }, 280)
    return () => clearTimeout(timer)
  }, [searchText, query])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    let q = supabase
      .from('listings')
      .select('id, title, price, condition, area_label, status, created_at, listing_images(storage_path, sort_order)')
      .eq('status', 'active')

    if (sortBy === 'low') q = q.order('price', { ascending: true }).order('created_at', { ascending: false })
    else if (sortBy === 'high') q = q.order('price', { ascending: false }).order('created_at', { ascending: false })
    else q = q.order('created_at', { ascending: false })

    if (category) q = q.eq('category_id', Number(category))
    if (query) q = q.ilike('title', `%${query}%`)

    q.range(page * PAGE, page * PAGE + PAGE).then(({ data, error }) => {
      if (cancelled) return
      if (error) setError(errMessage(error))
      else {
        const rows = (data ?? []) as unknown as ListingCard[]
        setHasMore(rows.length > PAGE)
        setItems((prev) => (page === 0 ? rows.slice(0, PAGE) : [...prev, ...rows.slice(0, PAGE)]))
      }
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [category, query, sortBy, page])

  const pickCategory = (id: string) => {
    setPage(0)
    setCategory((prev) => (prev === id ? '' : id))
  }

  const clearAll = () => {
    setSearchText('')
    setQuery('')
    setCategory('')
    setPage(0)
  }

  const handleSort = (next: SortBy) => {
    setPage(0)
    setSortBy(next)
  }

  const hasFilters = Boolean(category || query)

  const trust = [
    { Icon: Users, h: t('t1'), d: t('t1d') },
    { Icon: MessageCircle, h: t('t2'), d: t('t2d') },
    { Icon: MapPin, h: t('t3'), d: t('t3d') },
    { Icon: Flag, h: t('t4'), d: t('t4d') },
  ]

  return (
    <div className="space-y-6">
      {/* Hero section */}
      <section className="pt-3 md:pt-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
            style={{ backgroundColor: 'var(--cobalt-l)', borderColor: 'var(--line)', color: 'var(--cobalt)' }}
          >
            <ShieldCheck className="size-3.5" />
            {t('tagline')}
          </span>
          {liveCount !== null && (
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            >
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              {liveCount} {t('liveLabel')}
            </span>
          )}
        </div>

        <h1 className="font-display max-w-[16ch] text-[clamp(2.1rem,5.5vw,3.6rem)] font-extrabold leading-[1.03]">
          {t('heroA')}{' '}
          <span style={{ color: 'var(--cobalt)' }}>{t('heroB')}</span>
        </h1>
        <p className="mt-3 max-w-[46ch] text-base md:text-lg" style={{ color: 'var(--ink2)' }}>
          {t('heroSub')}
        </p>

        {/* Search bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setPage(0)
            setQuery(searchText.replace(/[%_\\]/g, ' ').trim())
          }}
          className="mt-5 flex h-14 max-w-2xl items-center gap-2.5 rounded-2xl border px-4 transition-shadow focus-within:ring-4"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--line)',
            ['--tw-ring-color' as string]: 'color-mix(in srgb, var(--cobalt) 18%, transparent)',
          }}
          role="search"
        >
          <Search className="size-5 shrink-0" style={{ color: 'var(--ink2)' }} />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t('searchPh')}
            aria-label={t('searchPh')}
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => {
                setSearchText('')
                setQuery('')
                setPage(0)
              }}
              aria-label="Clear search"
              className="grid size-7 place-items-center rounded-full hover:opacity-80"
              style={{ backgroundColor: 'var(--bg2)', color: 'var(--ink2)' }}
            >
              <X className="size-4" />
            </button>
          )}
        </form>
      </section>

      {/* Compact trust strip */}
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {trust.map(({ Icon, h, d }) => (
          <div
            key={h}
            className="flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <span
              className="grid size-8 shrink-0 place-items-center rounded-xl"
              style={{ backgroundColor: 'var(--cobalt-l)', color: 'var(--cobalt)' }}
            >
              <Icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{h}</p>
              <p className="truncate text-[11px]" style={{ color: 'var(--ink2)' }}>
                {d}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Category chips */}
      <section>
        <div
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
          role="group"
          aria-label={t('cats')}
        >
          <button
            onClick={() => {
              setPage(0)
              setCategory('')
            }}
            aria-pressed={category === ''}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors"
            style={
              category === ''
                ? { backgroundColor: 'var(--ink)', color: 'var(--bg)', borderColor: 'var(--ink)' }
                : { backgroundColor: 'var(--card)', color: 'var(--ink)', borderColor: 'var(--line)' }
            }
          >
            {t('allCats')}
          </button>
          {categories.map((c) => {
            const Icon = ICONS[c.name] ?? Package
            const active = category === String(c.id)
            return (
              <button
                key={c.id}
                onClick={() => pickCategory(String(c.id))}
                aria-pressed={active}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors"
                style={
                  active
                    ? { backgroundColor: 'var(--ink)', color: 'var(--bg)', borderColor: 'var(--ink)' }
                    : { backgroundColor: 'var(--card)', color: 'var(--ink)', borderColor: 'var(--line)' }
                }
              >
                <Icon className="size-4" />
                {cat(c.name)}
              </button>
            )
          })}
        </div>
      </section>

      {/* Toolbar: count + sort */}
      <section>
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
          style={{ borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold" style={{ color: 'var(--ink2)' }} aria-live="polite">
              {loading && page === 0
                ? t('loading')
                : `${items.length}${hasMore ? '+' : ''} ${items.length === 1 ? t('itemCount') : t('itemsCount')} ${hasFilters ? t('found') : t('forSale')}`}
            </span>
            {hasFilters && (
              <button
                onClick={clearAll}
                className="text-xs font-bold underline underline-offset-2"
                style={{ color: 'var(--cobalt)' }}
              >
                {t('clearFilters')}
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => handleSort(e.target.value as SortBy)}
            aria-label="Sort listings"
            className="h-10 rounded-xl border px-3 text-sm font-semibold outline-none"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <option value="new">{t('sortNew')}</option>
            <option value="low">{t('sortLow')}</option>
            <option value="high">{t('sortHigh')}</option>
          </select>
        </div>

        {error && <p className="alert-error mt-4">{error}</p>}

        {/* Skeleton loading on first page */}
        {loading && page === 0 ? (
          <div className="mt-5 grid grid-cols-2 gap-x-3.5 gap-y-7 md:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2.5">
                <div className="skeleton aspect-[4/3] w-full rounded-2xl" />
                <div className="skeleton h-4 w-4/5 rounded-md" />
                <div className="skeleton h-3 w-1/2 rounded-md" />
              </div>
            ))}
          </div>
        ) : items.length === 0 && !error ? (
          <div className="py-16 text-center">
            <Package className="mx-auto mb-3 size-10" style={{ color: 'var(--ink2)' }} />
            <p className="font-display text-lg font-bold">{t('none')}</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink2)' }}>
              {t('noneSub')}
            </p>
            {hasFilters && (
              <button onClick={clearAll} className="btn-ghost mt-4 h-10 px-4 text-sm">
                {t('clearFilters')}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-x-3.5 gap-y-7 md:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-4">
            {items.map((item) => (
              <ListingCardView key={item.id} item={item} />
            ))}
          </div>
        )}

        {hasMore && !loading && (
          <div className="mt-8 text-center">
            <button onClick={() => setPage((p) => p + 1)} className="btn-ghost h-11 px-6 text-sm">
              {t('more')}
            </button>
          </div>
        )}
        {loading && page > 0 && (
          <p className="mt-6 text-center text-sm" style={{ color: 'var(--ink2)' }}>
            {t('loading')}
          </p>
        )}
      </section>
    </div>
  )
}

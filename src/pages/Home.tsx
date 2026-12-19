import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Armchair, BedDouble, BookOpen, Bike, Flag, Laptop, MessageCircle, Package, ShieldCheck, Users, MapPin } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { conditionLabel, errMessage, formatPrice, photoUrl, sortedImages } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Category, ListingCard } from '../types'

const PAGE = 12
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
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState<number | null>(null)
  const listRef = useRef<HTMLElement>(null)

  useEffect(() => {
    supabase.from('categories').select('id, name').order('id').then(({ data }) => setCategories((data ?? []) as Category[]))
    supabase
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'active')
      .then(({ count }) => setLive(count ?? 0))
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    let q = supabase
      .from('listings')
      .select('id, title, price, condition, area_label, status, created_at, listing_images(storage_path, sort_order)')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE)
    if (category) q = q.eq('category_id', Number(category))
    if (query) q = q.ilike('title', `%${query}%`)
    q.then(({ data, error }) => {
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
  }, [category, query, page])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(0)
    setQuery(searchText.replace(/[%_\\]/g, ' ').trim())
    listRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const pickCategory = (id: string) => {
    setPage(0)
    setCategory(id)
    listRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const trust = [
    { Icon: Users, h: t('t1'), d: t('t1d') },
    { Icon: MessageCircle, h: t('t2'), d: t('t2d') },
    { Icon: MapPin, h: t('t3'), d: t('t3d') },
    { Icon: Flag, h: t('t4'), d: t('t4d') },
  ]

  return (
    <div className="space-y-8">
      {/* Bento hero */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-50 via-violet-100 to-fuchsia-50 p-6 shadow-sm md:col-span-2 md:p-10">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-indigo-700">
            <ShieldCheck className="size-3.5" /> {t('tagline')}
          </p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight md:text-5xl">
            {t('heroA')} <span className="text-indigo-600">{t('heroB')}</span>
          </h1>
          <p className="mt-4 max-w-xl text-gray-600">{t('heroSub')}</p>
          <form onSubmit={submit} className="mt-6 flex max-w-xl gap-2">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('searchPh')}
              className="min-w-0 flex-1 rounded-full border border-white bg-white px-5 py-3 shadow-sm outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button className="rounded-full bg-gray-900 px-6 py-3 font-medium text-white hover:bg-black">{t('search')}</button>
          </form>
        </div>

        <div className="grid gap-4">
          <Link to="/sell" className="group rounded-3xl bg-gray-900 p-6 text-white shadow-sm">
            <p className="text-xl font-bold">{t('sellTitle')}</p>
            <p className="mt-1 text-sm text-gray-300">{t('sellText')}</p>
            <span className="mt-4 inline-block rounded-full bg-white px-4 py-1.5 text-sm font-medium text-gray-900 group-hover:bg-indigo-100">
              {t('sell')} →
            </span>
          </Link>
          <div className="flex items-center gap-4 rounded-3xl bg-white p-6 shadow-sm">
            <span className="relative flex size-3">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-3 rounded-full bg-emerald-500" />
            </span>
            <div>
              <p className="text-3xl font-bold">{live ?? '–'}</p>
              <p className="text-sm text-gray-600">{t('liveLabel')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {trust.map(({ Icon, h, d }) => (
          <div key={h} className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <Icon className="mt-0.5 size-5 shrink-0 text-indigo-600" />
            <div>
              <p className="text-sm font-semibold">{h}</p>
              <p className="text-xs text-gray-500">{d}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Categories */}
      <section>
        <h2 className="mb-3 text-lg font-bold">{t('cats')}</h2>
        <div className="flex gap-3 overflow-x-auto pb-2">
          <button
            onClick={() => pickCategory('')}
            className={`flex w-28 shrink-0 flex-col items-center gap-2 rounded-2xl p-4 shadow-sm ${category === '' ? 'bg-indigo-600 text-white' : 'bg-white'}`}
          >
            <Package className="size-7" />
            <span className="text-center text-xs font-medium">{t('allCats')}</span>
          </button>
          {categories.map((c) => {
            const Icon = ICONS[c.name] ?? Package
            return (
              <button
                key={c.id}
                onClick={() => pickCategory(String(c.id))}
                className={`flex w-28 shrink-0 flex-col items-center gap-2 rounded-2xl p-4 shadow-sm ${category === String(c.id) ? 'bg-indigo-600 text-white' : 'bg-white'}`}
              >
                <Icon className="size-7" />
                <span className="text-center text-xs font-medium">{cat(c.name)}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Listings */}
      <section ref={listRef} className="space-y-4">
        <h2 className="text-lg font-bold">{t('latest')}</h2>
        {error && <p className="rounded-xl bg-red-100 p-3 text-red-800">{error}</p>}
        {!loading && items.length === 0 && !error && <p className="py-10 text-center text-gray-500">{t('none')}</p>}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => {
            const first = sortedImages(item.listing_images)[0]
            return (
              <Link key={item.id} to={`/products/${item.id}`} className="overflow-hidden rounded-2xl bg-white shadow-sm transition hover:shadow-md">
                {first ? (
                  <img src={photoUrl(first.storage_path)} alt={item.title} loading="lazy" className="aspect-square w-full object-cover" />
                ) : (
                  <div className="aspect-square w-full bg-gray-100" />
                )}
                <div className="space-y-1 p-3">
                  <p className="truncate font-medium">{item.title}</p>
                  <p className="font-bold text-indigo-700">{formatPrice(item.price)}</p>
                  <p className="text-xs text-gray-500">
                    {conditionLabel(item.condition)}
                    {item.area_label ? ` · ${item.area_label}` : ''}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
        {loading && <p className="text-center">{t('loading')}</p>}
        {hasMore && !loading && (
          <div className="text-center">
            <button onClick={() => setPage((p) => p + 1)} className="rounded-full border bg-white px-5 py-2">
              {t('more')}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
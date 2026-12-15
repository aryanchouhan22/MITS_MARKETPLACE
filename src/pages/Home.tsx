import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { conditionLabel, errMessage, formatPrice, photoUrl, sortedImages } from '../lib/format'
import type { Category, ListingCard } from '../types'

const PAGE = 12

export default function Home() {
  const [categories, setCategories] = useState<Category[]>([])
  const [items, setItems] = useState<ListingCard[]>([])
  const [category, setCategory] = useState('')
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('categories')
      .select('id, name')
      .order('id')
      .then(({ data }) => setCategories((data ?? []) as Category[]))
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    let q = supabase
      .from('listings')
      .select(
        'id, title, price, condition, area_label, status, created_at, listing_images(storage_path, sort_order)'
      )
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE)

    if (category) q = q.eq('category_id', Number(category))
    if (query) q = q.ilike('title', `%${query}%`)

    q.then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        setError(errMessage(error))
      } else {
        const rows = (data ?? []) as unknown as ListingCard[]
        setHasMore(rows.length > PAGE)
        const pageRows = rows.slice(0, PAGE)
        setItems((prev) => (page === 0 ? pageRows : [...prev, ...pageRows]))
      }
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [category, query, page])

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(0)
    setQuery(searchText.replace(/[%_\\]/g, ' ').trim())
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submitSearch} className="flex flex-wrap gap-2">
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search items"
          className="min-w-0 flex-1 rounded border px-3 py-2"
        />
        <select
          value={category}
          onChange={(e) => {
            setPage(0)
            setCategory(e.target.value)
          }}
          className="rounded border px-3 py-2"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button className="rounded bg-gray-900 px-4 py-2 text-white">Search</button>
      </form>

      {error && <p className="rounded bg-red-100 p-3 text-red-800">{error}</p>}

      {!loading && items.length === 0 && !error && (
        <p className="py-10 text-center text-gray-500">No listings found yet.</p>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => {
          const first = sortedImages(item.listing_images)[0]
          return (
            <Link key={item.id} to={`/products/${item.id}`} className="overflow-hidden rounded border">
              {first ? (
                <img
                  src={photoUrl(first.storage_path)}
                  alt={item.title}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="aspect-square w-full bg-gray-100" />
              )}
              <div className="space-y-1 p-3">
                <p className="truncate font-medium">{item.title}</p>
                <p className="font-bold">{formatPrice(item.price)}</p>
                <p className="text-xs text-gray-500">
                  {conditionLabel(item.condition)}
                  {item.area_label ? ` · ${item.area_label}` : ''}
                </p>
              </div>
            </Link>
          )
        })}
      </div>

      {loading && <p className="text-center">Loading...</p>}
      {hasMore && !loading && (
        <div className="text-center">
          <button onClick={() => setPage((p) => p + 1)} className="rounded border px-4 py-2">
            Load more
          </button>
        </div>
      )}
    </div>
  )
}
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { errMessage, formatPrice, photoUrl, sortedImages } from '../lib/format'
import type { ListingCard } from '../types'

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  sold: 'Sold',
  hidden: 'Hidden by admin',
  removed: 'Removed by admin',
}

export default function MyListings() {
  const { session } = useAuth()
  const [items, setItems] = useState<ListingCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!session) return
    const { data, error } = await supabase
      .from('listings')
      .select(
        'id, title, price, condition, area_label, status, created_at, listing_images(storage_path, sort_order)'
      )
      .eq('seller_id', session.user.id)
      .neq('status', 'deleted')
      .order('created_at', { ascending: false })
    if (error) setError(errMessage(error))
    else setItems((data ?? []) as unknown as ListingCard[])
    setLoading(false)
  }, [session])

  useEffect(() => {
    void load()
  }, [load])

  const change = async (id: string, status: 'active' | 'sold' | 'deleted') => {
    if (status === 'deleted' && !window.confirm('Delete this listing? This cannot be undone.')) return
    setBusyId(id)
    setError(null)
    const { error } = await supabase.rpc('change_my_listing_status', { p_id: id, p_new: status })
    if (error) setError(errMessage(error))
    await load()
    setBusyId(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My listings</h1>
        <Link to="/sell" className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white">
          New listing
        </Link>
      </div>

      {error && <p className="rounded bg-red-100 p-3 text-red-800">{error}</p>}
      {loading && <p>Loading...</p>}
      {!loading && items.length === 0 && (
        <p className="py-10 text-center text-gray-500">You have no listings yet.</p>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const first = sortedImages(item.listing_images)[0]
          const mine = item.status === 'active' || item.status === 'sold'
          return (
            <div key={item.id} className="flex gap-3 rounded border p-3">
              {first ? (
                <img
                  src={photoUrl(first.storage_path)}
                  alt=""
                  className="h-24 w-24 shrink-0 rounded object-cover"
                />
              ) : (
                <div className="h-24 w-24 shrink-0 rounded bg-gray-100" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <Link to={`/products/${item.id}`} className="block truncate font-medium">
                  {item.title}
                </Link>
                <p className="font-bold">{formatPrice(item.price)}</p>
                <p className="text-sm text-gray-600">{STATUS_LABEL[item.status] ?? item.status}</p>
                {mine && (
                  <div className="flex flex-wrap gap-2 pt-1 text-sm">
                    <Link to={`/edit/${item.id}`} className="rounded border px-2 py-1">
                      Edit
                    </Link>
                    {item.status === 'active' ? (
                      <button
                        disabled={busyId === item.id}
                        onClick={() => change(item.id, 'sold')}
                        className="rounded border px-2 py-1 disabled:opacity-50"
                      >
                        Mark sold
                      </button>
                    ) : (
                      <button
                        disabled={busyId === item.id}
                        onClick={() => change(item.id, 'active')}
                        className="rounded border px-2 py-1 disabled:opacity-50"
                      >
                        Relist
                      </button>
                    )}
                    <button
                      disabled={busyId === item.id}
                      onClick={() => change(item.id, 'deleted')}
                      className="rounded border border-red-300 px-2 py-1 text-red-700 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
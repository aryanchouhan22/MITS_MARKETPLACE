import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { errMessage, formatPrice, photoUrl, sortedImages } from '../lib/format'
import { useToast } from '../components/Toast'
import type { ListingCard } from '../types'

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string }> = {
  active: { label: 'Active', bg: 'var(--okbg)', color: 'var(--ok)' },
  sold: { label: 'Sold', bg: 'var(--bg2)', color: 'var(--ink2)' },
  hidden: { label: 'Hidden by admin', bg: 'var(--danger-bg)', color: 'var(--danger-ink)' },
  removed: { label: 'Removed by admin', bg: 'var(--danger-bg)', color: 'var(--danger-ink)' },
}

export default function MyListings() {
  const { session } = useAuth()
  const { toast } = useToast()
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
    else {
      toast(status === 'sold' ? 'Marked as sold' : status === 'active' ? 'Listing relisted' : 'Listing deleted')
    }
    await load()
    setBusyId(null)
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold">My listings</h1>
        <Link to="/sell" className="btn-marker h-10 px-4 text-sm">
          <Plus className="size-4" />
          New listing
        </Link>
      </div>

      {error && <p className="alert-error">{error}</p>}
      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-28 w-full rounded-2xl" />
          ))}
        </div>
      )}
      {!loading && items.length === 0 && (
        <div className="surface-card py-14 text-center">
          <p className="font-display text-lg font-bold">You have no listings yet.</p>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink2)' }}>
            Post an item in under 2 minutes.
          </p>
          <Link to="/sell" className="btn-primary mt-4 h-10 px-5 text-sm">
            Sell an item
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const first = sortedImages(item.listing_images)[0]
          const mine = item.status === 'active' || item.status === 'sold'
          const badge = STATUS_STYLE[item.status] ?? { label: item.status, bg: 'var(--bg2)', color: 'var(--ink2)' }
          return (
            <div key={item.id} className="surface-card flex gap-4 p-3.5">
              {first ? (
                <img
                  src={photoUrl(first.storage_path)}
                  alt=""
                  className="size-24 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div className="size-24 shrink-0 rounded-xl" style={{ backgroundColor: 'var(--bg2)' }} />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link to={`/products/${item.id}`} className="truncate font-bold hover:underline">
                    {item.title}
                  </Link>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                    style={{ backgroundColor: badge.bg, color: badge.color }}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="font-display text-lg font-extrabold" style={{ color: 'var(--cobalt)' }}>
                  {formatPrice(item.price)}
                </p>
                {mine && (
                  <div className="flex flex-wrap gap-2 pt-1.5 text-xs">
                    <Link to={`/edit/${item.id}`} className="btn-ghost h-8 px-3 text-xs">
                      Edit
                    </Link>
                    {item.status === 'active' ? (
                      <button
                        disabled={busyId === item.id}
                        onClick={() => change(item.id, 'sold')}
                        className="btn-ghost h-8 px-3 text-xs"
                      >
                        Mark sold
                      </button>
                    ) : (
                      <button
                        disabled={busyId === item.id}
                        onClick={() => change(item.id, 'active')}
                        className="btn-ghost h-8 px-3 text-xs"
                      >
                        Relist
                      </button>
                    )}
                    <button
                      disabled={busyId === item.id}
                      onClick={() => change(item.id, 'deleted')}
                      className="h-8 rounded-xl border px-3 text-xs font-semibold transition-opacity hover:opacity-80 disabled:opacity-50"
                      style={{
                        borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)',
                        color: 'var(--danger-ink)',
                        backgroundColor: 'var(--danger-bg)',
                      }}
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

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, MapPin, MessageCircle, ShieldAlert, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { conditionLabel, errMessage, formatPrice, photoUrl, sortedImages } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { ListingImage } from '../types'
import ReportBox from '../components/ReportBox'

type Detail = {
  id: string
  seller_id: string
  title: string
  description: string
  price: number
  condition: string
  area_label: string | null
  status: string
  created_at: string
  categories: { name: string } | null
  listing_images: ListingImage[]
}

export default function ProductDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { session, signInWithGoogle } = useAuth()
  const { t, cat } = useI18n()
  const [listing, setListing] = useState<Detail | null>(null)
  const [seller, setSeller] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)
  const [chatMsg, setChatMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    ;(async () => {
      const { data, error } = await supabase
        .from('listings')
        .select(
          'id, seller_id, title, description, price, condition, area_label, status, created_at, categories(name), listing_images(storage_path, sort_order)'
        )
        .eq('id', id)
        .maybeSingle()
      if (cancelled) return
      if (error) setError(errMessage(error))
      const row = data as unknown as Detail | null
      setListing(row)
      if (row) {
        const { data: s } = await supabase
          .from('public_profiles')
          .select('display_name')
          .eq('id', row.seller_id)
          .maybeSingle()
        if (!cancelled) setSeller(s?.display_name ?? 'MITS Student')
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  const startChat = async () => {
    if (!session) return signInWithGoogle()
    if (!listing || chatBusy) return
    setChatBusy(true)
    setChatMsg(null)
    const { data, error } = await supabase.rpc('start_conversation', { p_listing_id: listing.id })
    if (error) {
      setChatMsg(errMessage(error))
      setChatBusy(false)
    } else {
      navigate(`/chat/${data}`)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto grid max-w-5xl gap-6 pt-2 md:grid-cols-2">
        <div className="skeleton aspect-[4/3] w-full rounded-3xl" />
        <div className="space-y-4">
          <div className="skeleton h-6 w-28 rounded-full" />
          <div className="skeleton h-10 w-4/5 rounded-xl" />
          <div className="skeleton h-12 w-36 rounded-xl" />
          <div className="skeleton h-28 w-full rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!listing) {
    return (
      <div className="py-16 text-center">
        <p className="font-display text-xl font-bold">{error ?? 'This listing is not available.'}</p>
        <Link to="/" className="btn-ghost mt-4 h-10 px-4 text-sm">
          <ArrowLeft className="size-4" />
          {t('backHome')}
        </Link>
      </div>
    )
  }

  const images = sortedImages(listing.listing_images)
  const isOwner = session?.user.id === listing.seller_id

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-4">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-75"
        style={{ color: 'var(--cobalt)' }}
      >
        <ArrowLeft className="size-4" />
        {t('backHome')}
      </Link>

      <div className="grid gap-6 md:grid-cols-[1.15fr_1fr] md:items-start">
        {/* Photo gallery */}
        <div className="space-y-3">
          {images[selected] ? (
            <button
              type="button"
              onClick={() => setLightbox(true)}
              className="group relative block w-full overflow-hidden rounded-3xl border"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg2)' }}
              aria-label="Enlarge photo"
            >
              <img
                src={photoUrl(images[selected].storage_path)}
                alt={listing.title}
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              {listing.status === 'sold' && (
                <span
                  className="absolute right-4 top-4 rounded-lg px-3 py-1 text-xs font-extrabold uppercase tracking-wide shadow"
                  style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
                >
                  {t('sold')}
                </span>
              )}
            </button>
          ) : (
            <div
              className="grid aspect-[4/3] w-full place-items-center rounded-3xl border"
              style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--line)', color: 'var(--ink2)' }}
            >
              No photo
            </div>
          )}

          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((img, i) => (
                <button
                  key={img.storage_path}
                  type="button"
                  onClick={() => setSelected(i)}
                  className="shrink-0 overflow-hidden rounded-xl border-2 transition-all"
                  style={{
                    borderColor: i === selected ? 'var(--cobalt)' : 'var(--line)',
                    opacity: i === selected ? 1 : 0.72,
                  }}
                >
                  <img src={photoUrl(img.storage_path)} alt="" className="size-16 object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details panel */}
        <div className="space-y-4">
          <div>
            {listing.categories?.name && (
              <span
                className="inline-block rounded-full px-3 py-1 text-xs font-bold"
                style={{ backgroundColor: 'var(--cobalt-l)', color: 'var(--cobalt)' }}
              >
                {cat(listing.categories.name)}
              </span>
            )}
            <h1 className="font-display mt-2 text-2xl font-extrabold leading-tight md:text-3xl">
              {listing.title}
            </h1>
          </div>

          <div>
            <span className="price-tag price-tag-big">{formatPrice(listing.price)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm" style={{ color: 'var(--ink2)' }}>
            <span>
              Condition: <strong style={{ color: 'var(--ink)' }}>{conditionLabel(listing.condition)}</strong>
            </span>
            {listing.area_label && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" />
                <strong style={{ color: 'var(--ink)' }}>{listing.area_label}</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-4" />
              {new Date(listing.created_at).toLocaleDateString('en-IN')}
            </span>
          </div>

          <div className="surface-card p-4">
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{listing.description}</p>
          </div>

          {/* Seller card */}
          <div className="surface-card flex items-center gap-3 p-3.5">
            <span
              className="font-display grid size-11 shrink-0 place-items-center rounded-full text-lg font-extrabold"
              style={{ backgroundColor: '#ffe9a8', color: '#0e1330' }}
            >
              {(seller[0] || 'S').toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{seller}</p>
              <p className="text-xs" style={{ color: 'var(--ink2)' }}>
                {t('verifiedStudent')}
              </p>
            </div>
          </div>

          {/* Primary action */}
          {listing.status === 'active' && !isOwner && (
            <button onClick={startChat} disabled={chatBusy} className="btn-primary h-13 w-full text-base">
              <MessageCircle className="size-5" />
              {chatBusy ? t('loading') : t('chatSeller')}
            </button>
          )}

          {isOwner && (
            <div className="flex flex-wrap items-center gap-3">
              <Link to={`/edit/${listing.id}`} className="btn-primary h-11 flex-1 text-sm">
                {t('editListing')}
              </Link>
              <Link to="/my-listings" className="btn-ghost h-11 px-4 text-sm">
                {t('mine')}
              </Link>
            </div>
          )}

          {chatMsg && <p className="alert-error">{chatMsg}</p>}

          {/* Safety note + report */}
          <div
            className="flex flex-col gap-2 rounded-2xl border p-3.5 text-xs"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink2)' }}
          >
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--cobalt)' }} />
              <p>{t('safeTip')}</p>
            </div>
            {session && !isOwner && (
              <div className="pl-6">
                <ReportBox targetType="listing" targetId={listing.id} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && images[selected] && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(false)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightbox(false)}
            aria-label="Close image"
            className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white text-gray-900 shadow-lg"
          >
            <X className="size-5" />
          </button>
          <img
            src={photoUrl(images[selected].storage_path)}
            alt={listing.title}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { conditionLabel, errMessage, formatPrice, photoUrl, sortedImages } from '../lib/format'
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
  const [listing, setListing] = useState<Detail | null>(null)
  const [seller, setSeller] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState(0)
  const [chatMsg, setChatMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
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
        if (!cancelled) setSeller(s?.display_name ?? 'Student')
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  const startChat = async () => {
  if (!session) return signInWithGoogle()
  if (!listing) return
  setChatMsg(null)
  const { data, error } = await supabase.rpc('start_conversation', { p_listing_id: listing.id })
  if (error) setChatMsg(errMessage(error))
  else navigate(`/chat/${data}`)
}

  if (loading) return <p>Loading...</p>
  if (!listing) return <p>{error ?? 'This listing is not available.'}</p>

  const images = sortedImages(listing.listing_images)
  const isOwner = session?.user.id === listing.seller_id

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-2">
        {images[selected] ? (
          <img
            src={photoUrl(images[selected].storage_path)}
            alt={listing.title}
            className="aspect-square w-full rounded border object-cover"
          />
        ) : (
          <div className="aspect-square w-full rounded bg-gray-100" />
        )}
        <div className="flex gap-2">
          {images.map((img, i) => (
            <button key={img.storage_path} onClick={() => setSelected(i)}>
              <img
                src={photoUrl(img.storage_path)}
                alt=""
                className={`h-16 w-16 rounded border object-cover ${i === selected ? 'ring-2 ring-blue-600' : ''}`}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <Link to="/" className="text-sm text-blue-700">
          Back to marketplace
        </Link>
        <h1 className="text-2xl font-bold">{listing.title}</h1>
        <p className="text-xl font-bold">{formatPrice(listing.price)}</p>
        {listing.status === 'sold' && (
          <p className="inline-block rounded bg-gray-200 px-2 py-1 text-sm font-medium">Sold</p>
        )}
        <p className="text-sm text-gray-600">
          {listing.categories?.name} · {conditionLabel(listing.condition)}
          {listing.area_label ? ` · ${listing.area_label}` : ''}
        </p>
        <p className="whitespace-pre-wrap">{listing.description}</p>
        <p className="text-sm text-gray-600">
          Listed by {seller} on {new Date(listing.created_at).toLocaleDateString('en-IN')}
        </p>

        {listing.status === 'active' && !isOwner && (
          <button onClick={startChat} className="rounded bg-blue-600 px-4 py-2 text-white">
            Chat with Seller
          </button>
        )}
        {isOwner && <p className="text-sm text-gray-600">This is your listing.</p>}
        {chatMsg && <p className="rounded bg-gray-100 p-2 text-sm">{chatMsg}</p>}

        <p className="text-xs text-gray-500">
        {session && !isOwner && <ReportBox targetType="listing" targetId={listing.id} />}
          Meet in a public place on campus and inspect the item before you pay.
        </p>
      </div>
    </div>
  )
}
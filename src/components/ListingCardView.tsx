import { Link } from 'react-router-dom'
import { Package } from 'lucide-react'
import { conditionLabel, formatPrice, photoUrl, sortedImages } from '../lib/format'
import type { ListingCard } from '../types'

const TINTS = [
  ['#9db4ff', '#5b73e8'],
  ['#ffd9a0', '#f4a259'],
  ['#b7e4c7', '#52b788'],
  ['#f7b8c4', '#e26d8a'],
  ['#cdb4f6', '#8a63d2'],
  ['#a5dff0', '#3fa7c9'],
  ['#ffe08a', '#e0b000'],
  ['#c9d1e6', '#7d89ad'],
]

function tintFor(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0
  return TINTS[Math.abs(hash) % TINTS.length]
}

export function ListingPhoto({
  title,
  storagePath,
  previewUrl,
  id,
  price,
  sold,
  showTag = true,
  className = '',
}: {
  title: string
  storagePath?: string
  previewUrl?: string
  id: string
  price: number
  sold?: boolean
  showTag?: boolean
  className?: string
}) {
  const src = previewUrl ?? (storagePath ? photoUrl(storagePath) : null)
  const [a, b] = tintFor(id)

  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl ${sold ? 'opacity-75 grayscale' : ''} ${className}`}
      style={{ background: src ? 'var(--bg2)' : `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {src ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="grid h-full w-full place-items-center text-white/90">
          <Package className="size-10 drop-shadow-sm" />
        </div>
      )}
      {showTag && <span className="price-tag price-tag-card">{formatPrice(price)}</span>}
      {sold && (
        <span
          className="absolute right-2.5 top-2.5 rounded-lg px-2.5 py-0.5 text-xs font-bold shadow-sm"
          style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
        >
          SOLD
        </span>
      )}
    </div>
  )
}

export default function ListingCardView({ item }: { item: ListingCard }) {
  const first = sortedImages(item.listing_images)[0]
  return (
    <Link
      to={`/products/${item.id}`}
      className="group block rounded-2xl text-left transition-transform duration-200 hover:-translate-y-0.5"
    >
      <ListingPhoto
        id={item.id}
        title={item.title}
        storagePath={first?.storage_path}
        price={item.price}
        sold={item.status === 'sold'}
      />
      <div className="pt-2.5">
        <h3 className="line-clamp-2 font-sans text-[15px] font-semibold leading-snug tracking-normal group-hover:underline group-hover:underline-offset-2" style={{ color: 'var(--ink)' }}>
          {item.title}
        </h3>
        <p className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ink2)' }}>
          {conditionLabel(item.condition)}
          {item.area_label ? ` · ${item.area_label}` : ''}
        </p>
      </div>
    </Link>
  )
}

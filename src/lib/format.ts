import { supabase } from './supabase'
import type { ListingImage } from '../types'

export const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'like_new', label: 'Like new' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'for_parts', label: 'For parts' },
]

export const conditionLabel = (v: string) => CONDITIONS.find((c) => c.value === v)?.label ?? v

export const formatPrice = (n: number) =>
  n === 0
    ? 'Free'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(n)

export const photoUrl = (path: string) =>
  supabase.storage.from('listing-photos').getPublicUrl(path).data.publicUrl

export const sortedImages = (imgs: ListingImage[]) =>
  [...imgs].sort((a, b) => a.sort_order - b.sort_order)

export const errMessage = (e: unknown) =>
  typeof e === 'object' && e !== null && 'message' in e
    ? String((e as { message: unknown }).message)
    : 'Something went wrong'
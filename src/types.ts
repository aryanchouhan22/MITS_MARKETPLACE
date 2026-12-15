export type Category = { id: number; name: string }

export type ListingImage = { storage_path: string; sort_order: number }

export type ListingCard = {
  id: string
  title: string
  price: number
  condition: string
  area_label: string | null
  status: string
  created_at: string
  listing_images: ListingImage[]
}
const MAX_SIDE = 1280
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']

// Re-draws the photo on a canvas and saves it as WebP. This shrinks it and drops
// all metadata, including GPS location.
export async function prepareImage(file: File): Promise<Blob> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Only JPEG, PNG or WebP photos are allowed')
  if (file.size > 15 * 1024 * 1024) throw new Error('Each photo must be under 15 MB')

  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not process photo')
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.8))
  if (!blob) throw new Error('Could not process photo')
  if (blob.size > 3 * 1024 * 1024) throw new Error('Photo is still too large after compression')
  return blob
}
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ImagePlus, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { prepareImage } from '../lib/images'
import { CONDITIONS, conditionLabel, errMessage } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { useToast } from '../components/Toast'
import { ListingPhoto } from '../components/ListingCardView'
import type { Category } from '../types'

export default function Sell() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const { t, cat } = useI18n()
  const { toast } = useToast()

  const [categories, setCategories] = useState<Category[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [condition, setCondition] = useState('good')
  const [categoryId, setCategoryId] = useState('')
  const [areaLabel, setAreaLabel] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('categories')
      .select('id, name')
      .order('id')
      .then(({ data }) => {
        const rows = (data ?? []) as Category[]
        setCategories(rows)
        if (rows.length > 0 && !categoryId) setCategoryId(String(rows[0].id))
      })
  }, [])

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    setFiles((prev) => [...prev, ...picked].slice(0, 4))
    e.target.value = ''
  }

  const submit = async () => {
    if (busy || !session) return
    setError(null)

    const trimmedTitle = title.trim()
    const trimmedDesc = description.trim()
    const p = Number(price)
    if (trimmedTitle.length < 3 || trimmedTitle.length > 100)
      return setError('Title must be 3 to 100 characters')
    if (trimmedDesc.length < 10 || trimmedDesc.length > 2000)
      return setError('Description must be 10 to 2000 characters')
    if (price === '' || Number.isNaN(p) || p < 0 || p > 99999999)
      return setError('Enter a valid price')
    if (!categoryId) return setError('Choose a category')
    if (files.length < 1) return setError('Add at least 1 photo')

    setBusy(true)
    const uploaded: string[] = []
    try {
      for (const f of files) {
        const blob = await prepareImage(f)
        const path = `${session.user.id}/${crypto.randomUUID()}.webp`
        const { error } = await supabase.storage
          .from('listing-photos')
          .upload(path, blob, { contentType: 'image/webp', upsert: false })
        if (error) throw error
        uploaded.push(path)
      }

      const { data, error } = await supabase.rpc('create_listing', {
        p_title: trimmedTitle,
        p_description: trimmedDesc,
        p_price: p,
        p_condition: condition,
        p_area_label: areaLabel.trim() || null,
        p_category_id: Number(categoryId),
        p_image_paths: uploaded,
      })
      if (error) throw error
      toast('Listing published!')
      navigate(`/products/${data}`)
    } catch (e) {
      if (uploaded.length) await supabase.storage.from('listing-photos').remove(uploaded)
      setError(errMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pt-2">
      <div>
        <h1 className="font-display text-3xl font-extrabold md:text-4xl">{t('sellTitle')}</h1>
        <p className="mt-1 text-sm md:text-base" style={{ color: 'var(--ink2)' }}>
          {t('sellSub')}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        {/* Form */}
        <div className="surface-card space-y-4 p-5 md:p-6">
          <h2 className="font-display text-xl font-bold">About the item</h2>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder="Engineering drawing kit, barely used"
              className="field-input"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="field-input"
            >
              <option value="">Choose category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {cat(c.name)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold">Condition</span>
            <div className="flex flex-wrap gap-2">
              {CONDITIONS.map((c) => {
                const active = condition === c.value
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCondition(c.value)}
                    className="h-9 rounded-full border px-4 text-sm font-semibold transition-colors"
                    style={
                      active
                        ? { backgroundColor: 'var(--ink)', color: 'var(--bg)', borderColor: 'var(--ink)' }
                        : { backgroundColor: 'var(--card)', color: 'var(--ink)', borderColor: 'var(--line)' }
                    }
                  >
                    {c.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="Brand, how old it is, what comes with it, and any defects."
              className="field-input"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold">Price (₹)</label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="500"
                className="field-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">Where to find it</label>
              <input
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                maxLength={60}
                placeholder="Hostel 3 (optional)"
                className="field-input"
              />
            </div>
          </div>

          {/* Photo picker */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              Photos ({files.length}/4)
            </label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {previews.map((src, i) => (
                <div
                  key={src}
                  className="relative aspect-square overflow-hidden rounded-2xl border"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                    aria-label="Remove photo"
                    className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/75 text-white hover:bg-red-600"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {files.length < 4 && (
                <label
                  className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed text-xs font-semibold transition-colors hover:opacity-80"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--ink2)' }}
                >
                  <ImagePlus className="size-6" />
                  <span>Add photo</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={onPick}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            <p className="mt-2 text-xs" style={{ color: 'var(--ink2)' }}>
              Photos are automatically compressed and GPS metadata is stripped before upload.
            </p>
          </div>

          <p className="text-xs" style={{ color: 'var(--ink2)' }}>
            Don&apos;t put your phone number or address here. Buyers will message you in the app.
          </p>

          {error && <p className="alert-error">{error}</p>}

          <button onClick={submit} disabled={busy} className="btn-primary h-13 w-full text-base">
            {busy ? t('publishing') : t('publish')}
          </button>
        </div>

        {/* Live Card Preview */}
        <aside className="lg:sticky lg:top-20">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--ink2)' }}>
            {t('previewLabel')}
          </p>
          <div className="surface-card p-3">
            <ListingPhoto
              id="preview"
              title={title || 'Preview'}
              previewUrl={previews[0]}
              price={price === '' ? 0 : Number(price) || 0}
            />
            <div className="pt-2.5">
              <h3 className="line-clamp-2 font-sans text-[15px] font-semibold leading-snug tracking-normal">
                {title.trim() || 'Your title appears here'}
              </h3>
              <p className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ink2)' }}>
                {conditionLabel(condition)}
                {areaLabel.trim() ? ` · ${areaLabel.trim()}` : ''}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

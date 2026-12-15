import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { prepareImage } from '../lib/images'
import { CONDITIONS, errMessage } from '../lib/format'
import type { Category } from '../types'

export default function Sell() {
  const { session } = useAuth()
  const navigate = useNavigate()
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
      .then(({ data }) => setCategories((data ?? []) as Category[]))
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

    const t = title.trim()
    const d = description.trim()
    const p = Number(price)
    if (t.length < 3 || t.length > 100) return setError('Title must be 3 to 100 characters')
    if (d.length < 10 || d.length > 2000) return setError('Description must be 10 to 2000 characters')
    if (price === '' || Number.isNaN(p) || p < 0 || p > 99999999) return setError('Enter a valid price')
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
        p_title: t,
        p_description: d,
        p_price: p,
        p_condition: condition,
        p_area_label: areaLabel.trim() || null,
        p_category_id: Number(categoryId),
        p_image_paths: uploaded,
      })
      if (error) throw error
      navigate(`/products/${data}`)
    } catch (e) {
      if (uploaded.length) await supabase.storage.from('listing-photos').remove(uploaded)
      setError(errMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">Sell an item</h1>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={100}
        placeholder="Title"
        className="w-full rounded border px-3 py-2"
      />
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={2000}
        rows={5}
        placeholder="Describe the item. Do not include phone numbers or your address; use chat."
        className="w-full rounded border px-3 py-2"
      />
      <input
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        type="number"
        min="0"
        placeholder="Price in INR"
        className="w-full rounded border px-3 py-2"
      />
      <div className="flex gap-2">
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="flex-1 rounded border px-3 py-2"
        >
          <option value="">Category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          className="flex-1 rounded border px-3 py-2"
        >
          {CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <input
        value={areaLabel}
        onChange={(e) => setAreaLabel(e.target.value)}
        maxLength={60}
        placeholder="General area, e.g. Hostel block B (optional)"
        className="w-full rounded border px-3 py-2"
      />

      <div className="space-y-2">
        <p className="text-sm">Photos ({files.length}/4)</p>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onPick} />
        <div className="flex flex-wrap gap-2">
          {previews.map((src, i) => (
            <div key={src} className="relative">
              <img src={src} alt="" className="h-20 w-20 rounded border object-cover" />
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white"
              >
                x
              </button>
            </div>
          ))}
        </div>
      </div>

      {error && <p className="rounded bg-red-100 p-2 text-red-800">{error}</p>}
      <button
        onClick={submit}
        disabled={busy}
        className="w-full rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {busy ? 'Publishing...' : 'Publish listing'}
      </button>
    </div>
  )
}
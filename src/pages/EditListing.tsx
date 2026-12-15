import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { CONDITIONS, errMessage } from '../lib/format'
import type { Category } from '../types'

type Form = {
  title: string
  description: string
  price: string
  condition: string
  categoryId: string
  areaLabel: string
}

export default function EditListing() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { session } = useAuth()
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState<Form | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('categories')
      .select('id, name')
      .order('id')
      .then(({ data }) => setCategories((data ?? []) as Category[]))
  }, [])

  useEffect(() => {
    if (!id || !session) return
    let cancelled = false
    supabase
      .from('listings')
      .select('title, description, price, condition, area_label, category_id, status')
      .eq('id', id)
      .eq('seller_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        if (data && (data.status === 'active' || data.status === 'sold')) {
          setForm({
            title: data.title,
            description: data.description,
            price: String(data.price),
            condition: data.condition,
            categoryId: String(data.category_id),
            areaLabel: data.area_label ?? '',
          })
        }
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, session])

  const set = (key: keyof Form, value: string) =>
    setForm((f) => (f ? { ...f, [key]: value } : f))

  const save = async () => {
    if (!form || !id || saving) return
    setError(null)
    const t = form.title.trim()
    const d = form.description.trim()
    const p = Number(form.price)
    if (t.length < 3 || t.length > 100) return setError('Title must be 3 to 100 characters')
    if (d.length < 10 || d.length > 2000) return setError('Description must be 10 to 2000 characters')
    if (form.price === '' || Number.isNaN(p) || p < 0 || p > 99999999) return setError('Enter a valid price')

    setSaving(true)
    const { data, error } = await supabase
      .from('listings')
      .update({
        title: t,
        description: d,
        price: p,
        condition: form.condition,
        category_id: Number(form.categoryId),
        area_label: form.areaLabel.trim() || null,
      })
      .eq('id', id)
      .select('id')
    if (error || !data || data.length === 0) {
      setError(error ? errMessage(error) : 'Could not save. This listing may no longer be editable.')
      setSaving(false)
      return
    }
    navigate(`/products/${id}`)
  }

  if (loading) return <p>Loading...</p>
  if (!form)
    return (
      <p>
        This listing was not found or can no longer be edited.{' '}
        <Link to="/my-listings" className="text-blue-700">
          Back to my listings
        </Link>
      </p>
    )

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">Edit listing</h1>
      <input
        value={form.title}
        onChange={(e) => set('title', e.target.value)}
        maxLength={100}
        className="w-full rounded border px-3 py-2"
      />
      <textarea
        value={form.description}
        onChange={(e) => set('description', e.target.value)}
        maxLength={2000}
        rows={5}
        className="w-full rounded border px-3 py-2"
      />
      <input
        value={form.price}
        onChange={(e) => set('price', e.target.value)}
        type="number"
        min="0"
        className="w-full rounded border px-3 py-2"
      />
      <div className="flex gap-2">
        <select
          value={form.categoryId}
          onChange={(e) => set('categoryId', e.target.value)}
          className="flex-1 rounded border px-3 py-2"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={form.condition}
          onChange={(e) => set('condition', e.target.value)}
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
        value={form.areaLabel}
        onChange={(e) => set('areaLabel', e.target.value)}
        maxLength={60}
        placeholder="General area (optional)"
        className="w-full rounded border px-3 py-2"
      />
      <p className="text-sm text-gray-500">Photos can't be changed after publishing yet.</p>
      {error && <p className="rounded bg-red-100 p-2 text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        <Link to="/my-listings" className="rounded border px-4 py-2">
          Cancel
        </Link>
      </div>
    </div>
  )
}
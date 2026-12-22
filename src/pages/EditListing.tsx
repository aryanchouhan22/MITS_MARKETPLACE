import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'
import { CONDITIONS, errMessage } from '../lib/format'
import { useToast } from '../components/Toast'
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
  const { toast } = useToast()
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
    toast('Changes saved')
    navigate(`/products/${id}`)
  }

  if (loading) return <p className="py-10 text-center text-sm" style={{ color: 'var(--ink2)' }}>Loading...</p>
  if (!form)
    return (
      <div className="py-14 text-center">
        <p className="font-display text-lg font-bold">This listing was not found or can no longer be edited.</p>
        <Link to="/my-listings" className="btn-ghost mt-4 h-10 px-4 text-sm">
          Back to my listings
        </Link>
      </div>
    )

  return (
    <div className="mx-auto max-w-2xl space-y-5 pt-2">
      <h1 className="font-display text-3xl font-extrabold">Edit listing</h1>
      <div className="surface-card space-y-4 p-5 md:p-6">
        <div>
          <label className="mb-1.5 block text-sm font-semibold">Title</label>
          <input
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            maxLength={100}
            className="field-input"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-semibold">Description</label>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            maxLength={2000}
            rows={5}
            className="field-input"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Price (₹)</label>
            <input
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
              type="number"
              min="0"
              className="field-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">General area (optional)</label>
            <input
              value={form.areaLabel}
              onChange={(e) => set('areaLabel', e.target.value)}
              maxLength={60}
              placeholder="e.g. Hostel 3"
              className="field-input"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Category</label>
            <select
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              className="field-input"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Condition</label>
            <select
              value={form.condition}
              onChange={(e) => set('condition', e.target.value)}
              className="field-input"
            >
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs" style={{ color: 'var(--ink2)' }}>
          Photos can&apos;t be changed after publishing yet.
        </p>
        {error && <p className="alert-error">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button onClick={save} disabled={saving} className="btn-primary h-11 flex-1 text-sm">
            {saving ? 'Saving...' : 'Save changes'}
          </button>
          <Link to="/my-listings" className="btn-ghost h-11 px-5 text-sm">
            Cancel
          </Link>
        </div>
      </div>
    </div>
  )
}

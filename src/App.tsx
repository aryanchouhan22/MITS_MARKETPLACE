import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

export default function App() {
  const [status, setStatus] = useState('Checking connection...')

  useEffect(() => {
    supabase.auth.getSession().then(({ error }) => {
      setStatus(error ? 'Connection failed: ' + error.message : 'Connected to Supabase')
    })
  }, [])

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">MITS Marketplace</h1>
      <p className="mt-2">{status}</p>
    </div>
  )
}
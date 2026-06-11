'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { register } from '@/lib/auth'

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    name: '', email: '', password: '',
    restaurant_name: '', restaurant_address: '', restaurant_phone: '',
  })
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await register({
        ...form,
        restaurant_address: form.restaurant_address || undefined,
        restaurant_phone: form.restaurant_phone || undefined,
      })
      toast.success('Restaurant created!')
      router.replace('/dashboard')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  const field = (key: keyof typeof form, label: string, type = 'text', required = true) => (
    <div>
      <label className="text-xs text-text-secondary uppercase tracking-wider block mb-1.5">{label}</label>
      <input
        type={type}
        className="input"
        value={form[key]}
        onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))}
        required={required}
      />
    </div>
  )

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-sm"
      >
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-bold text-text-primary mb-1">
            Table<span className="text-accent">Flow</span>
          </h1>
          <p className="text-text-secondary text-sm">Create your restaurant account</p>
        </div>

        <div className="card">
          <form onSubmit={submit} className="space-y-3">
            <p className="text-xs text-text-secondary uppercase tracking-wider font-medium">Your info</p>
            {field('name', 'Full Name')}
            {field('email', 'Email', 'email')}
            {field('password', 'Password', 'password')}

            <p className="text-xs text-text-secondary uppercase tracking-wider font-medium pt-2">Restaurant</p>
            {field('restaurant_name', 'Restaurant Name')}
            {field('restaurant_address', 'Address', 'text', false)}
            {field('restaurant_phone', 'Phone', 'tel', false)}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center mt-2 disabled:opacity-60"
            >
              {loading ? 'Creating…' : 'Create Account'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-text-secondary mt-4">
          Already have an account?{' '}
          <Link href="/login" className="text-accent hover:underline">Sign in</Link>
        </p>
      </motion.div>
    </div>
  )
}

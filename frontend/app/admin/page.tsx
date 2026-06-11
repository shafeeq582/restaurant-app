'use client'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { LogOut, Building2, TrendingUp, ShoppingBag, Activity } from 'lucide-react'
import api from '@/lib/api'
import { logout } from '@/lib/auth'

interface PlatformStats {
  total_restaurants: number
  active_restaurants: number
  total_revenue: number
  total_orders: number
}

interface AdminRestaurant {
  id: string
  name: string
  owner_id: string
  address: string | null
  phone: string | null
  plan: string
  is_active: boolean
  created_at: string
}

export default function AdminPage() {
  const [stats, setStats] = useState<PlatformStats | null>(null)
  const [restaurants, setRestaurants] = useState<AdminRestaurant[]>([])

  const load = async () => {
    const [s, r] = await Promise.all([
      api.get('/admin/stats'),
      api.get('/admin/restaurants'),
    ])
    setStats(s.data)
    setRestaurants(r.data)
  }
  useEffect(() => { load() }, [])

  const toggleActive = async (id: string, current: boolean) => {
    await api.put(`/admin/restaurants/${id}`, null, { params: { is_active: !current } })
    toast.success(`Restaurant ${current ? 'deactivated' : 'activated'}`)
    await load()
  }

  const statCards = stats ? [
    { label: 'Total Restaurants', value: stats.total_restaurants, icon: Building2 },
    { label: 'Active', value: stats.active_restaurants, icon: Activity },
    { label: 'Total Revenue', value: `₹${Number(stats.total_revenue).toFixed(2)}`, icon: TrendingUp },
    { label: 'Total Orders', value: stats.total_orders, icon: ShoppingBag },
  ] : []

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border px-6 py-4 flex items-center justify-between">
        <div>
          <span className="font-display text-xl font-bold">Table<span className="text-accent">Flow</span></span>
          <span className="ml-3 text-[10px] uppercase tracking-widest text-text-secondary border border-border rounded px-1.5 py-0.5">Admin</span>
        </div>
        <button onClick={logout}>
          <LogOut size={16} className="text-text-secondary hover:text-danger transition-colors" />
        </button>
      </header>

      <div className="p-7">
        <h1 className="font-display text-2xl font-bold mb-6">Platform Overview</h1>

        <div className="grid grid-cols-4 gap-4 mb-8">
          {statCards.map((s, i) => {
            const Icon = s.icon
            return (
              <motion.div key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[11px] uppercase tracking-wider text-text-secondary">{s.label}</p>
                  <Icon size={14} className="text-text-secondary" />
                </div>
                <p className="text-2xl font-semibold text-text-primary">{s.value}</p>
              </motion.div>
            )
          })}
        </div>

        <div className="card p-0 overflow-hidden">
          <div className="px-5 py-3 border-b border-border">
            <h2 className="text-sm font-semibold">All Restaurants</h2>
          </div>
          {restaurants.length === 0 ? (
            <p className="text-center text-text-secondary py-12 text-sm">No restaurants registered</p>
          ) : (
            restaurants.map((r, i) => (
              <motion.div
                key={r.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: Math.min(i, 4) * 0.04 }}
                className={`flex items-center gap-4 px-5 h-16 ${i % 2 === 0 ? 'bg-surface' : 'bg-[#161616]'}`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary truncate">{r.name}</p>
                  <p className="text-xs text-text-secondary">{r.address || 'No address'}</p>
                </div>
                <span className={`badge ${r.plan === 'pro' ? 'bg-accent/15 text-accent' : 'bg-border text-text-secondary'}`}>{r.plan}</span>
                <span className={`badge ${r.is_active ? 'badge-available' : 'badge-cancelled'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>
                <span className="text-xs text-text-secondary w-24">{format(new Date(r.created_at), 'MMM d, yyyy')}</span>
                <button
                  onClick={() => toggleActive(r.id, r.is_active)}
                  className={`text-xs px-2.5 py-1 rounded border transition-colors duration-150 ${r.is_active ? 'border-danger/40 text-danger hover:bg-danger/10' : 'border-success/40 text-success hover:bg-success/10'}`}
                >
                  {r.is_active ? 'Deactivate' : 'Activate'}
                </button>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

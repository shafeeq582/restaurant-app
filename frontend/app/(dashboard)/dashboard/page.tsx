'use client'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts'
import api from '@/lib/api'
import { TrendingUp, ShoppingBag, DollarSign, Users } from 'lucide-react'

interface Summary {
  total_revenue: number
  total_expenses: number
  profit: number
  orders_today: number
  revenue_today: number
}

interface Order {
  id: string
  table_id: string
  status: string
  total: number
  created_at: string
  items: { name: string; quantity: number }[]
}

const statusColors: Record<string, string> = {
  pending: 'badge-pending',
  preparing: 'badge-preparing',
  ready: 'badge-ready',
  served: 'badge-served',
  paid: 'badge-paid',
  cancelled: 'badge-cancelled',
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [chartData, setChartData] = useState<{ hour: string; revenue: number }[]>([])

  useEffect(() => {
    api.get('/accounting/summary').then(({ data }) => setSummary(data))
    api.get('/orders/?').then(({ data }) => setOrders(data.slice(0, 8)))
    // Build hourly chart from today's transactions
    api.get('/accounting/transactions').then(({ data }) => {
      const hours: Record<number, number> = {}
      const now = new Date()
      data
        .filter((t: { type: string; date: string }) => t.type === 'income')
        .forEach((t: { date: string; amount: number }) => {
          const d = new Date(t.date)
          if (d.toDateString() === now.toDateString()) {
            const h = d.getHours()
            hours[h] = (hours[h] || 0) + t.amount
          }
        })
      const chart = Array.from({ length: 12 }, (_, i) => {
        const h = 8 + i
        return { hour: `${h > 12 ? h - 12 : h}${h >= 12 ? 'pm' : 'am'}`, revenue: hours[h] || 0 }
      })
      setChartData(chart)
    })
  }, [])

  const stats = [
    { label: "Today's Revenue", value: `₹${summary?.revenue_today?.toFixed(2) ?? '—'}`, icon: DollarSign, accent: true },
    { label: "Orders Today", value: summary?.orders_today ?? '—', icon: ShoppingBag, accent: false },
    { label: "Total Profit", value: `₹${summary?.profit?.toFixed(2) ?? '—'}`, icon: TrendingUp, accent: false },
    { label: "Total Revenue", value: `₹${summary?.total_revenue?.toFixed(2) ?? '—'}`, icon: DollarSign, accent: false },
  ]

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-text-primary mb-6">Dashboard</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat, i) => {
          const Icon = stat.icon
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="card"
            >
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">{stat.label}</p>
                <Icon size={14} className="text-text-secondary" />
              </div>
              <p className={`text-2xl font-semibold ${stat.accent ? 'text-accent' : 'text-text-primary'}`}>
                {stat.value}
              </p>
            </motion.div>
          )
        })}
      </div>

      {/* Split: orders feed + chart */}
      <div className="flex gap-6">
        {/* Orders feed */}
        <div className="flex-[3] card">
          <h2 className="text-sm font-semibold text-text-primary mb-4">Live Orders</h2>
          {orders.length === 0 ? (
            <p className="text-text-secondary text-sm py-8 text-center">No orders yet today</p>
          ) : (
            <div className="space-y-0">
              {orders.map((order, i) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.04 }}
                  className={`flex items-center gap-4 px-3 py-3 text-sm rounded ${i % 2 === 0 ? 'bg-surface' : 'bg-[#161616]'}`}
                >
                  <span className="text-text-secondary w-20 text-xs truncate">
                    {order.id.slice(0, 8)}
                  </span>
                  <span className="flex-1 text-text-secondary text-xs">
                    {order.items?.length ?? 0} items
                  </span>
                  <span className="text-text-primary font-medium">₹{Number(order.total).toFixed(2)}</span>
                  <span className={statusColors[order.status] || 'badge'}>{order.status}</span>
                  <span className="text-text-secondary text-xs w-20 text-right">
                    {formatDistanceToNow(new Date(order.created_at), { addSuffix: true })}
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Hourly chart */}
        <div className="flex-[2] card">
          <h2 className="text-sm font-semibold text-text-primary mb-4">Hourly Revenue</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#8A857E' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#8A857E' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: '#1C1C1C', border: '1px solid #262626', borderRadius: 8, fontSize: 12 }}
                cursor={{ fill: 'rgba(224,123,63,0.08)' }}
              />
              <Bar dataKey="revenue" fill="#E07B3F" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}

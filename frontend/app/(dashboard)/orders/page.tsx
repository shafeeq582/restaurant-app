'use client'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import api from '@/lib/api'
import { useWebSocket } from '@/lib/websocket'
import { useAuth } from '@/hooks/useAuth'

interface Order {
  id: string
  table_id: string
  status: string
  total: number
  note: string | null
  created_at: string
  items: { id: string; name: string; price: number; quantity: number }[]
}

const STATUSES = ['pending', 'preparing', 'ready', 'served', 'paid', 'cancelled']
const statusColors: Record<string, string> = {
  pending: 'badge-pending', preparing: 'badge-preparing', ready: 'badge-ready',
  served: 'badge-served', paid: 'badge-paid', cancelled: 'badge-cancelled',
}

const nextStatus: Record<string, string> = {
  pending: 'preparing', preparing: 'ready', ready: 'served', served: 'paid',
}

export default function OrdersPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [filter, setFilter] = useState('all')

  const fetch = async () => {
    const params = filter !== 'all' ? `?status=${filter}` : ''
    const { data } = await api.get(`/orders/${params}`)
    setOrders(data)
  }

  useEffect(() => { fetch() }, [filter])

  useWebSocket(user?.restaurant_id ?? null, {
    new_order: () => { fetch(); toast.info('New order received') },
    order_status_changed: () => fetch(),
  })

  const advance = async (order: Order) => {
    const next = nextStatus[order.status]
    if (!next) return
    await api.put(`/orders/${order.id}/status`, { status: next })
    await fetch()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold">Orders</h1>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {['all', ...STATUSES].map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded text-sm capitalize transition-colors duration-150 ${
              filter === s ? 'bg-accent text-bg font-medium' : 'border border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-text-secondary">No orders found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order, i) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 4) * 0.04 }}
              className="card"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-xs text-text-secondary font-mono">#{order.id.slice(0, 8)}</span>
                    <span className={statusColors[order.status]}>{order.status}</span>
                  </div>
                  <p className="text-xs text-text-secondary">
                    {formatDistanceToNow(new Date(order.created_at), { addSuffix: true })}
                  </p>
                </div>
                <span className="text-lg font-semibold text-text-primary">₹{Number(order.total).toFixed(2)}</span>
              </div>

              <div className="space-y-1 mb-3">
                {order.items.map(item => (
                  <div key={item.id} className="flex items-center gap-2 text-sm">
                    <span className="text-text-secondary text-xs">{item.quantity}×</span>
                    <span className="text-text-primary">{item.name}</span>
                    <span className="text-text-secondary ml-auto">₹{Number(item.price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {order.note && (
                <p className="text-xs text-text-secondary italic mb-3 bg-surface rounded px-2 py-1">
                  Note: {order.note}
                </p>
              )}

              {nextStatus[order.status] && (
                <button
                  onClick={() => advance(order)}
                  className="btn-primary text-xs h-8"
                >
                  Mark as {nextStatus[order.status]}
                </button>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}

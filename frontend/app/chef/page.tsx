'use client'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { LogOut, Clock } from 'lucide-react'
import { toast } from 'sonner'
import { formatDistanceToNow, differenceInMinutes } from 'date-fns'
import api from '@/lib/api'
import { useWebSocket } from '@/lib/websocket'
import { useAuth } from '@/hooks/useAuth'
import { logout } from '@/lib/auth'

interface OrderItem {
  id: string
  name: string
  quantity: number
  checked?: boolean
}

interface Order {
  id: string
  table_id: string
  status: string
  total: number
  note: string | null
  created_at: string
  items: OrderItem[]
}

export default function ChefPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [checkedItems, setCheckedItems] = useState<Record<string, Set<string>>>({})

  const load = async () => {
    const [pending, preparing] = await Promise.all([
      api.get('/orders/?status=pending'),
      api.get('/orders/?status=preparing'),
    ])
    setOrders([...pending.data, ...preparing.data])
  }

  useEffect(() => {
    load()
    const interval = setInterval(() => setOrders(o => [...o]), 30000)
    return () => clearInterval(interval)
  }, [])

  useWebSocket(user?.restaurant_id ?? null, {
    new_order: () => { load(); toast.info('New order in kitchen') },
    order_status_changed: () => load(),
  })

  const advance = async (order: Order) => {
    const next = order.status === 'pending' ? 'preparing' : 'ready'
    await api.put(`/orders/${order.id}/status`, { status: next })
    await load()
    toast.success(`Order marked as ${next}`)
  }

  const toggleItem = (orderId: string, itemId: string) => {
    setCheckedItems(prev => {
      const set = new Set(prev[orderId] || [])
      if (set.has(itemId)) set.delete(itemId)
      else set.add(itemId)
      return { ...prev, [orderId]: set }
    })
  }

  const pending = orders.filter(o => o.status === 'pending')
  const preparing = orders.filter(o => o.status === 'preparing')

  const OrderCard = ({ order }: { order: Order }) => {
    const age = differenceInMinutes(new Date(), new Date(order.created_at))
    const isOld = age > 15
    const checked = checkedItems[order.id] || new Set()

    return (
      <motion.div
        key={order.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        layout
        className={`relative bg-elevated rounded-lg border p-4 mb-3 ${isOld ? 'border-danger' : 'border-border'}`}
      >
        {isOld && (
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-danger rounded-l-lg" />
        )}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-lg">
              T{order.table_id?.slice(-4) ?? '?'}
            </span>
            <span className={`badge badge-${order.status}`}>{order.status}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-text-secondary">
            <Clock size={11} />
            {formatDistanceToNow(new Date(order.created_at), { addSuffix: false })}
          </div>
        </div>

        <div className="space-y-1.5 mb-3">
          {order.items.map(item => (
            <label key={item.id} className="flex items-center gap-2 cursor-pointer group">
              <input
                type="checkbox"
                checked={checked.has(item.id)}
                onChange={() => toggleItem(order.id, item.id)}
                className="accent-accent"
              />
              <span className={`text-sm transition-colors ${checked.has(item.id) ? 'line-through text-text-secondary' : 'text-text-primary'}`}>
                {item.quantity}× {item.name}
              </span>
            </label>
          ))}
        </div>

        {order.note && (
          <p className="text-xs text-text-secondary italic bg-surface rounded px-2 py-1 mb-3">
            {order.note}
          </p>
        )}

        <button
          onClick={() => advance(order)}
          className="btn-primary w-full justify-center text-xs h-8"
        >
          {order.status === 'pending' ? 'Start Preparing' : 'Mark Ready'}
        </button>
      </motion.div>
    )
  }

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border px-5 py-4 flex items-center justify-between">
        <span className="font-display text-xl font-bold">
          Table<span className="text-accent">Flow</span>
          <span className="text-text-secondary text-sm font-sans font-normal ml-2">Kitchen</span>
        </span>
        <div className="flex items-center gap-4">
          <span className="text-sm text-text-secondary">{user?.name}</span>
          <button onClick={logout}>
            <LogOut size={16} className="text-text-secondary hover:text-danger transition-colors" />
          </button>
        </div>
      </header>

      <div className="p-5 flex gap-5">
        {/* To Prepare */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="font-display font-bold text-lg">To Prepare</h2>
            <span className="badge bg-warning/15 text-warning">{pending.length}</span>
          </div>
          {pending.length === 0 ? (
            <div className="card text-center py-10">
              <p className="text-text-secondary text-sm">Queue is clear 🎉</p>
            </div>
          ) : (
            pending.map(order => <OrderCard key={order.id} order={order} />)
          )}
        </div>

        {/* Preparing */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="font-display font-bold text-lg">Preparing</h2>
            <span className="badge bg-info/15 text-info">{preparing.length}</span>
          </div>
          {preparing.length === 0 ? (
            <div className="card text-center py-10">
              <p className="text-text-secondary text-sm">Nothing in progress</p>
            </div>
          ) : (
            preparing.map(order => <OrderCard key={order.id} order={order} />)
          )}
        </div>
      </div>
    </div>
  )
}

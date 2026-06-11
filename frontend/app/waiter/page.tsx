'use client'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Bell, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { useWebSocket } from '@/lib/websocket'
import { useAuth } from '@/hooks/useAuth'
import { logout } from '@/lib/auth'

interface Table { id: string; number: number; capacity: number; status: string; alert_active: boolean }
interface MenuItem { id: string; name: string; category: string | null; price: number; available: boolean }
interface Order { id: string; status: string; total: number; items: { name: string; quantity: number }[] }

export default function WaiterPage() {
  const { user } = useAuth()
  const [tables, setTables] = useState<Table[]>([])
  const [menu, setMenu] = useState<MenuItem[]>([])
  const [selected, setSelected] = useState<Table | null>(null)
  const [tab, setTab] = useState<'orders' | 'new'>('orders')
  const [tableOrders, setTableOrders] = useState<Order[]>([])
  const [cart, setCart] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')

  const loadTables = async () => {
    const { data } = await api.get('/tables/')
    setTables(data)
  }

  useEffect(() => {
    loadTables()
    api.get('/menu/').then(({ data }) => setMenu(data.filter((m: MenuItem) => m.available)))
  }, [])

  useWebSocket(user?.restaurant_id ?? null, {
    customer_alert: (data) => {
      setTables(prev => prev.map(t => t.id === data.table_id ? { ...t, alert_active: true } : t))
      toast.warning(`Table ${data.table_number}: ${data.message}`)
    },
    new_order: () => loadTables(),
  })

  const openTable = async (table: Table) => {
    setSelected(table)
    setTab('orders')
    setCart({})
    setNote('')
    const { data } = await api.get(`/orders/?table_id=${table.id}`)
    setTableOrders(data.filter((o: Order) => !['paid', 'cancelled'].includes(o.status)))
  }

  const adjust = (id: string, delta: number) => {
    setCart(prev => {
      const next = { ...prev, [id]: (prev[id] || 0) + delta }
      if (next[id] <= 0) delete next[id]
      return next
    })
  }

  const placeOrder = async () => {
    if (!selected) return
    const items = Object.entries(cart).map(([menu_item_id, quantity]) => ({ menu_item_id, quantity }))
    if (!items.length) return
    try {
      await api.post('/orders/', { table_id: selected.id, items, note })
      toast.success('Order placed')
      setCart({})
      setNote('')
      setTab('orders')
      const { data } = await api.get(`/orders/?table_id=${selected.id}`)
      setTableOrders(data.filter((o: Order) => !['paid', 'cancelled'].includes(o.status)))
    } catch {
      toast.error('Failed to place order')
    }
  }

  const dismissAlert = async (tableId: string) => {
    await api.post(`/tables/${tableId}/alert/dismiss`)
    await loadTables()
    if (selected?.id === tableId) setSelected(prev => prev ? { ...prev, alert_active: false } : null)
  }

  const categories = Array.from(new Set(menu.map(m => m.category || 'Other')))

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border px-5 py-4 flex items-center justify-between">
        <span className="font-display text-xl font-bold">Table<span className="text-accent">Flow</span></span>
        <div className="flex items-center gap-4">
          <span className="text-sm text-text-secondary capitalize">{user?.name} · Waiter</span>
          <button onClick={logout}><LogOut size={16} className="text-text-secondary hover:text-danger transition-colors" /></button>
        </div>
      </header>

      <div className="p-5">
        <h2 className="font-display text-xl font-bold mb-4">Tables</h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
          {tables.map(table => (
            <motion.div
              key={table.id}
              onClick={() => openTable(table)}
              className={`card cursor-pointer hover:border-accent/40 transition-all duration-150 aspect-square flex flex-col justify-between ${table.alert_active ? 'animate-pulse-ring border-accent' : ''}`}
            >
              <div className="text-2xl font-display font-bold">{table.number}</div>
              <div>
                <span className={`badge badge-${table.status}`}>{table.status}</span>
                {table.alert_active && <p className="text-[10px] text-accent mt-1">🔔 Needs attention</p>}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Bottom sheet */}
      <AnimatePresence>
        {selected && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/65 z-40" onClick={() => setSelected(null)} />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="fixed bottom-0 left-0 right-0 bg-elevated border-t border-border z-50 rounded-t-xl max-h-[85vh] flex flex-col"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <h3 className="font-display font-bold">Table {selected.number}</h3>
                  {selected.alert_active && (
                    <button onClick={() => dismissAlert(selected.id)} className="text-xs text-accent border border-accent/30 rounded px-2 py-0.5">Dismiss alert</button>
                  )}
                </div>
                <button onClick={() => setSelected(null)}><X size={18} className="text-text-secondary" /></button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-border">
                {(['orders', 'new'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`flex-1 py-3 text-sm font-medium capitalize transition-colors duration-150 ${tab === t ? 'text-accent border-b-2 border-accent' : 'text-text-secondary'}`}
                  >
                    {t === 'new' ? 'New Order' : 'Active Orders'}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                {tab === 'orders' ? (
                  tableOrders.length === 0 ? (
                    <p className="text-text-secondary text-sm text-center py-8">No active orders</p>
                  ) : (
                    tableOrders.map(order => (
                      <div key={order.id} className="card mb-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className={`badge badge-${order.status}`}>{order.status}</span>
                          <span className="font-semibold">₹{Number(order.total).toFixed(2)}</span>
                        </div>
                        {order.items.map((item, i) => (
                          <p key={i} className="text-sm text-text-secondary">{item.quantity}× {item.name}</p>
                        ))}
                      </div>
                    ))
                  )
                ) : (
                  <div>
                    {categories.map(cat => (
                      <div key={cat} className="mb-4">
                        <p className="text-xs uppercase tracking-wider text-text-secondary mb-2">{cat}</p>
                        {menu.filter(m => (m.category || 'Other') === cat).map(item => (
                          <div key={item.id} className="flex items-center justify-between py-2">
                            <div>
                              <p className="text-sm text-text-primary">{item.name}</p>
                              <p className="text-xs text-text-secondary">₹{item.price}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button onClick={() => adjust(item.id, -1)} className="w-7 h-7 rounded border border-border text-text-secondary hover:border-accent hover:text-accent flex items-center justify-center text-lg leading-none">−</button>
                              <span className="w-5 text-center text-sm">{cart[item.id] || 0}</span>
                              <button onClick={() => adjust(item.id, 1)} className="w-7 h-7 rounded border border-border text-text-secondary hover:border-accent hover:text-accent flex items-center justify-center text-lg leading-none">+</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                    <textarea placeholder="Note for kitchen (optional)" className="input h-16 resize-none mt-2 mb-4" value={note} onChange={e => setNote(e.target.value)} />
                    <button
                      onClick={placeOrder}
                      disabled={!Object.keys(cart).length}
                      className="btn-primary w-full justify-center disabled:opacity-40"
                    >
                      Place Order · {Object.values(cart).reduce((a, b) => a + b, 0)} items
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

'use client'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Minus, X, Bell, CheckCircle } from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Restaurant { id: string; name: string; logo_url: string | null }
interface TableInfo { id: string; number: number; capacity: number }
interface MenuItemData {
  id: string; name: string; category: string | null
  price: number; description: string | null; image_url: string | null
}

function CartSheet({
  cart, menu, adjust, onPlace, onClose, cartTotal,
}: {
  cart: Record<string, number>
  menu: MenuItemData[]
  adjust: (id: string, delta: number) => void
  onPlace: (note: string) => void
  onClose: () => void
  cartTotal: number
}) {
  const [note, setNote] = useState('')
  const items = Object.entries(cart)
    .map(([id, qty]) => ({ item: menu.find(m => m.id === id)!, qty }))
    .filter(x => x.item)

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/65 z-40" onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'tween', duration: 0.25 }}
        className="fixed bottom-0 left-0 right-0 bg-elevated border-t border-border z-50 rounded-t-xl max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="font-display font-bold">Your Order</h3>
          <button onClick={onClose}><X size={18} className="text-text-secondary" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {items.map(({ item, qty }) => (
            <div key={item.id} className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-sm text-text-primary">{item.name}</p>
                <p className="text-xs text-text-secondary">₹{item.price} each</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => adjust(item.id, -1)}
                  className="w-7 h-7 rounded-full border border-border flex items-center justify-center"
                >
                  <Minus size={12} />
                </button>
                <span className="w-5 text-center text-sm">{qty}</span>
                <button
                  onClick={() => adjust(item.id, 1)}
                  className="w-7 h-7 rounded-full bg-accent text-bg flex items-center justify-center"
                >
                  <Plus size={12} />
                </button>
              </div>
              <span className="text-sm font-medium w-16 text-right">₹{(item.price * qty).toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div className="px-5 pb-6 pt-3 border-t border-border">
          <textarea
            placeholder="Note for kitchen (optional)"
            className="input h-16 resize-none mb-3"
            value={note}
            onChange={e => setNote(e.target.value)}
          />
          <div className="flex items-center justify-between mb-3">
            <span className="text-text-secondary text-sm">Total</span>
            <span className="font-display font-bold text-lg text-accent">₹{cartTotal.toFixed(2)}</span>
          </div>
          <button onClick={() => onPlace(note)} className="btn-primary w-full justify-center h-12">
            Place Order
          </button>
        </div>
      </motion.div>
    </>
  )
}

export default function CustomerOrderPage({ params }: { params: { qr_token: string } }) {
  const { qr_token } = params
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [table, setTable] = useState<TableInfo | null>(null)
  const [menu, setMenu] = useState<MenuItemData[]>([])
  const [cart, setCart] = useState<Record<string, number>>({})
  const [activeCategory, setActiveCategory] = useState('All')
  const [cartOpen, setCartOpen] = useState(false)
  const [alertOpen, setAlertOpen] = useState(false)
  const [alertMsg, setAlertMsg] = useState('')
  const [orderPlaced, setOrderPlaced] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    axios.get(`${API}/customer/${qr_token}/menu`)
      .then(({ data }) => {
        setRestaurant(data.restaurant)
        setTable(data.table)
        setMenu(data.menu)
      })
      .catch(() => setError('Invalid QR code or table not found'))
      .finally(() => setLoading(false))
  }, [qr_token])

  const categories = ['All', ...Array.from(new Set(menu.map(m => m.category || 'Other')))]
  const filtered = activeCategory === 'All' ? menu : menu.filter(m => (m.category || 'Other') === activeCategory)

  const adjust = (id: string, delta: number) => {
    setCart(prev => {
      const next = { ...prev, [id]: (prev[id] || 0) + delta }
      if (next[id] <= 0) delete next[id]
      return next
    })
  }

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0)
  const cartTotal = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = menu.find(m => m.id === id)
    return sum + (item ? item.price * qty : 0)
  }, 0)

  const placeOrder = async (note: string) => {
    const items = Object.entries(cart).map(([menu_item_id, quantity]) => ({ menu_item_id, quantity }))
    try {
      await axios.post(`${API}/customer/${qr_token}/order`, { items, note })
      setOrderPlaced(true)
      setCartOpen(false)
      setCart({})
    } catch {
      toast.error('Failed to place order. Please try again.')
    }
  }

  const callWaiter = async () => {
    if (!alertMsg.trim()) return
    try {
      await axios.post(`${API}/customer/${qr_token}/alert`, { message: alertMsg })
      toast.success('Waiter has been notified')
      setAlertOpen(false)
      setAlertMsg('')
    } catch {
      toast.error('Could not send alert')
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="h-8 w-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
    </div>
  )

  if (error) return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <p className="text-text-secondary text-sm">{error}</p>
    </div>
  )

  if (orderPlaced) return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
        <CheckCircle size={48} className="text-success mx-auto mb-4" />
        <h2 className="font-display text-2xl font-bold mb-2">Order Placed!</h2>
        <p className="text-text-secondary text-sm mb-6">Your order is being prepared. We'll serve it shortly.</p>
        <button onClick={() => setOrderPlaced(false)} className="btn-ghost">Order More</button>
      </motion.div>
    </div>
  )

  return (
    <div className="min-h-screen bg-bg pb-32">
      {/* Header */}
      <div className="bg-elevated border-b border-border px-4 pt-6 pb-4">
        {restaurant?.logo_url && (
          <img src={restaurant.logo_url} alt="logo" className="w-10 h-10 rounded-full object-cover mb-2" />
        )}
        <h1 className="font-display text-xl font-bold text-text-primary">{restaurant?.name}</h1>
        <p className="text-text-secondary text-sm">Table {table?.number}</p>
      </div>

      {/* Category nav */}
      <div className="sticky top-0 z-10 bg-bg border-b border-border">
        <div className="flex gap-2 overflow-x-auto px-4 py-3">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors duration-150 flex-shrink-0 ${
                activeCategory === cat ? 'bg-accent text-bg font-medium' : 'border border-border text-text-secondary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Menu items */}
      <div className="px-4 pt-4 space-y-3">
        {filtered.map((item, i) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 4) * 0.04 }}
            className="card flex items-center gap-3"
          >
            {item.image_url && (
              <img src={item.image_url} alt={item.name} className="w-16 h-16 rounded object-cover flex-shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-primary">{item.name}</p>
              {item.description && (
                <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">{item.description}</p>
              )}
              <p className="text-sm font-semibold text-accent mt-1">₹{item.price}</p>
            </div>
            <div className="flex-shrink-0">
              {cart[item.id] ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => adjust(item.id, -1)}
                    className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-text-secondary hover:border-accent hover:text-accent transition-colors"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-5 text-center text-sm font-medium">{cart[item.id]}</span>
                  <button
                    onClick={() => adjust(item.id, 1)}
                    className="w-7 h-7 rounded-full bg-accent text-bg flex items-center justify-center hover:bg-accent-hover transition-colors"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => adjust(item.id, 1)}
                  className="w-8 h-8 rounded-full bg-accent text-bg flex items-center justify-center hover:bg-accent-hover transition-colors"
                >
                  <Plus size={14} />
                </button>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Floating cart bar */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-6 left-4 right-4 z-20"
          >
            <button
              onClick={() => setCartOpen(true)}
              className="w-full bg-accent text-bg rounded-xl h-14 flex items-center justify-between px-5 font-medium"
            >
              <div className="flex items-center gap-2">
                <div className="bg-bg/20 rounded-lg w-7 h-7 flex items-center justify-center text-sm font-bold">
                  {cartCount}
                </div>
                <span>View Order</span>
              </div>
              <span className="font-semibold">₹{cartTotal.toFixed(2)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Call waiter FAB */}
      <button
        onClick={() => setAlertOpen(true)}
        className="fixed bottom-24 right-4 z-20 w-12 h-12 rounded-full bg-elevated border border-border flex items-center justify-center hover:border-accent transition-colors"
      >
        <Bell size={18} className="text-accent" />
      </button>

      {/* Cart sheet */}
      <AnimatePresence>
        {cartOpen && (
          <CartSheet
            cart={cart} menu={menu} adjust={adjust}
            onPlace={placeOrder} onClose={() => setCartOpen(false)} cartTotal={cartTotal}
          />
        )}
      </AnimatePresence>

      {/* Alert sheet */}
      <AnimatePresence>
        {alertOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 z-40" onClick={() => setAlertOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="fixed bottom-0 left-0 right-0 bg-elevated border-t border-border z-50 rounded-t-xl p-5"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-bold">Call Waiter</h3>
                <button onClick={() => setAlertOpen(false)}><X size={18} className="text-text-secondary" /></button>
              </div>
              <textarea
                placeholder="What do you need? (e.g. More water, extra napkins)"
                className="input h-24 resize-none mb-4"
                value={alertMsg}
                onChange={e => setAlertMsg(e.target.value)}
              />
              <button onClick={callWaiter} className="btn-primary w-full justify-center">
                <Bell size={14} /> Notify Waiter
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

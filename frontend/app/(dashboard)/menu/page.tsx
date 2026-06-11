'use client'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'

interface MenuItem {
  id: string
  name: string
  category: string | null
  price: number
  quantity: number
  description: string | null
  image_url: string | null
  available: boolean
}

const emptyForm = { name: '', category: '', price: '', quantity: '0', description: '', image_url: '', available: true }

export default function MenuPage() {
  const [items, setItems] = useState<MenuItem[]>([])
  const [activeCategory, setActiveCategory] = useState('All')
  const [modal, setModal] = useState<{ open: boolean; item?: MenuItem }>({ open: false })
  const [form, setForm] = useState(emptyForm)

  const fetchMenu = async () => {
    const { data } = await api.get('/menu/')
    setItems(data)
  }
  useEffect(() => { fetchMenu() }, [])

  const categories = ['All', ...Array.from(new Set(items.map(i => i.category || 'Other').filter(Boolean)))]
  const filtered = activeCategory === 'All' ? items : items.filter(i => (i.category || 'Other') === activeCategory)

  const openAdd = () => { setForm(emptyForm); setModal({ open: true }) }
  const openEdit = (item: MenuItem) => {
    setForm({
      name: item.name, category: item.category || '', price: String(item.price),
      quantity: String(item.quantity), description: item.description || '',
      image_url: item.image_url || '', available: item.available,
    })
    setModal({ open: true, item })
  }

  const save = async () => {
    const payload = {
      name: form.name, category: form.category || null, price: +form.price,
      quantity: +form.quantity, description: form.description || null,
      image_url: form.image_url || null, available: form.available,
    }
    try {
      if (modal.item) {
        await api.put(`/menu/${modal.item.id}`, payload)
        toast.success('Item updated')
      } else {
        await api.post('/menu/', payload)
        toast.success('Item added')
      }
      await fetchMenu()
      setModal({ open: false })
    } catch {
      toast.error('Failed to save item')
    }
  }

  const deleteItem = async (id: string) => {
    try {
      await api.delete(`/menu/${id}`)
      await fetchMenu()
      toast.success('Item deleted')
    } catch {
      toast.error('Failed to delete item')
    }
  }

  const toggleAvailable = async (item: MenuItem) => {
    await api.put(`/menu/${item.id}`, { available: !item.available })
    await fetchMenu()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold">Menu</h1>
        <button onClick={openAdd} className="btn-primary"><Plus size={14} /> Add Item</button>
      </div>

      {/* Category tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1.5 rounded text-sm whitespace-nowrap transition-colors duration-150 ${
              activeCategory === cat
                ? 'bg-accent text-bg font-medium'
                : 'border border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Menu list */}
      <div className="card p-0 overflow-hidden">
        {filtered.length === 0 ? (
          <p className="text-center text-text-secondary py-12 text-sm">No items in this category</p>
        ) : (
          filtered.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: Math.min(i, 4) * 0.04 }}
              className={`flex items-center gap-4 px-5 h-16 ${i % 2 === 0 ? 'bg-surface' : 'bg-[#161616]'}`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text-primary truncate">{item.name}</p>
                {item.description && (
                  <p className="text-xs text-text-secondary truncate">{item.description}</p>
                )}
              </div>

              <span className="text-sm font-semibold text-text-primary w-20 text-right">
                ₹{Number(item.price).toFixed(2)}
              </span>

              <span className="badge bg-border text-text-secondary w-16 justify-center">
                qty {item.quantity}
              </span>

              {/* Toggle */}
              <button
                onClick={() => toggleAvailable(item)}
                className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${item.available ? 'bg-success' : 'bg-border'}`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform duration-200 ${item.available ? 'translate-x-4' : 'translate-x-0.5'}`} />
              </button>

              <div className="flex gap-1">
                <button onClick={() => openEdit(item)} className="p-1.5 text-text-secondary hover:text-text-primary transition-colors">
                  <Pencil size={13} />
                </button>
                <button onClick={() => deleteItem(item.id)} className="p-1.5 text-text-secondary hover:text-danger transition-colors">
                  <Trash2 size={13} />
                </button>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Add/Edit modal */}
      <AnimatePresence>
        {modal.open && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 z-40"
              onClick={() => setModal({ open: false })}
            />
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-elevated border border-border rounded-xl w-full max-w-md p-6">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-display font-bold text-lg">{modal.item ? 'Edit Item' : 'Add Item'}</h3>
                  <button onClick={() => setModal({ open: false })}><X size={18} className="text-text-secondary" /></button>
                </div>
                <div className="space-y-3">
                  <input placeholder="Item name" className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
                  <input placeholder="Category (e.g. Starters)" className="input" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))} />
                  <div className="flex gap-3">
                    <input placeholder="Price (₹)" type="number" className="input" value={form.price} onChange={e => setForm(p => ({ ...p, price: e.target.value }))} />
                    <input placeholder="Quantity" type="number" className="input" value={form.quantity} onChange={e => setForm(p => ({ ...p, quantity: e.target.value }))} />
                  </div>
                  <textarea
                    placeholder="Description (optional)"
                    className="input h-20 resize-none py-2.5"
                    value={form.description}
                    onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  />
                  <input placeholder="Image URL (optional)" className="input" value={form.image_url} onChange={e => setForm(p => ({ ...p, image_url: e.target.value }))} />
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setForm(p => ({ ...p, available: !p.available }))}
                      className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${form.available ? 'bg-success' : 'bg-border'}`}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform duration-200 ${form.available ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </button>
                    <span className="text-sm text-text-secondary">Available</span>
                  </div>
                </div>
                <div className="flex gap-2 mt-5">
                  <button onClick={() => setModal({ open: false })} className="btn-ghost flex-1 justify-center">Cancel</button>
                  <button onClick={save} className="btn-primary flex-1 justify-center">Save</button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

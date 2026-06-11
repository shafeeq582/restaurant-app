'use client'
import { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, X, QrCode, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { useWebSocket } from '@/lib/websocket'
import { useAuth } from '@/hooks/useAuth'

interface Table {
  id: string
  number: number
  capacity: number
  status: 'available' | 'occupied' | 'reserved'
  qr_token: string
  alert_active: boolean
}

export default function TablesPage() {
  const { user } = useAuth()
  const [tables, setTables] = useState<Table[]>([])
  const [selected, setSelected] = useState<Table | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [newTable, setNewTable] = useState({ number: '', capacity: '' })
  const qrRef = useRef<HTMLImageElement>(null)

  const fetchTables = async () => {
    const { data } = await api.get('/tables/')
    setTables(data)
  }

  useEffect(() => { fetchTables() }, [])

  useWebSocket(user?.restaurant_id ?? null, {
    customer_alert: (data) => {
      setTables(prev => prev.map(t => t.id === data.table_id ? { ...t, alert_active: true } : t))
      toast.warning(`Table ${data.table_number} needs attention: ${data.message}`)
    },
    alert_dismissed: (data) => {
      setTables(prev => prev.map(t => t.id === data.table_id ? { ...t, alert_active: false } : t))
    },
  })

  const addTable = async () => {
    if (!newTable.number || !newTable.capacity) return
    try {
      await api.post('/tables/', { number: +newTable.number, capacity: +newTable.capacity })
      await fetchTables()
      setShowAdd(false)
      setNewTable({ number: '', capacity: '' })
      toast.success('Table added')
    } catch {
      toast.error('Failed to add table')
    }
  }

  const updateStatus = async (id: string, status: string) => {
    await api.put(`/tables/${id}`, { status })
    await fetchTables()
    setSelected(prev => prev ? { ...prev, status: status as Table['status'] } : null)
  }

  const dismissAlert = async (id: string) => {
    await api.post(`/tables/${id}/alert/dismiss`)
    setTables(prev => prev.map(t => t.id === id ? { ...t, alert_active: false } : t))
    setSelected(prev => prev ? { ...prev, alert_active: false } : null)
  }

  const loadQR = (table: Table) => {
    setSelected(table)
  }

  const statusColors: Record<string, string> = {
    available: 'badge-available',
    occupied: 'badge-occupied',
    reserved: 'badge-reserved',
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold">Tables</h1>
        <button onClick={() => setShowAdd(true)} className="btn-primary">
          <Plus size={14} /> Add Table
        </button>
      </div>

      {/* Table grid */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4">
        {tables.map((table, i) => (
          <motion.div
            key={table.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 4) * 0.04 }}
            onClick={() => loadQR(table)}
            className={`card cursor-pointer hover:border-accent/40 transition-all duration-150 aspect-square flex flex-col justify-between ${
              table.alert_active ? 'animate-pulse-ring border-accent' : ''
            }`}
          >
            <div className="text-3xl font-display font-bold text-text-primary">
              {table.number}
            </div>
            <div>
              <p className="text-text-secondary text-xs mb-2">{table.capacity} seats</p>
              <span className={statusColors[table.status]}>{table.status}</span>
              {table.alert_active && (
                <p className="text-[10px] text-accent mt-1 font-medium">🔔 Alert</p>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Side drawer */}
      <AnimatePresence>
        {selected && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 z-40"
              onClick={() => setSelected(null)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="fixed right-0 top-0 h-full w-80 bg-elevated border-l border-border z-50 p-6 flex flex-col"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-display text-lg font-bold">Table {selected.number}</h2>
                <button onClick={() => setSelected(null)} className="text-text-secondary hover:text-text-primary">
                  <X size={18} />
                </button>
              </div>

              {/* QR Code */}
              <div className="flex flex-col items-center mb-6">
                <img
                  src={`${process.env.NEXT_PUBLIC_API_URL}/tables/${selected.id}/qr`}
                  alt="QR Code"
                  className="w-48 h-48 border border-border rounded"
                />
                <p className="text-xs text-text-secondary mt-2">/order/{selected.qr_token.slice(0, 12)}…</p>
              </div>

              {/* Status */}
              <div className="mb-4">
                <p className="text-xs text-text-secondary uppercase tracking-wider mb-2">Status</p>
                <div className="flex gap-2">
                  {(['available', 'occupied', 'reserved'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => updateStatus(selected.id, s)}
                      className={`px-3 py-1.5 rounded text-xs font-medium capitalize transition-colors duration-150 ${
                        selected.status === s
                          ? 'bg-accent text-bg'
                          : 'border border-border text-text-secondary hover:border-accent'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {selected.alert_active && (
                <button
                  onClick={() => dismissAlert(selected.id)}
                  className="btn-ghost w-full justify-center mt-2"
                >
                  Dismiss Alert
                </button>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Add modal */}
      <AnimatePresence>
        {showAdd && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 z-40"
              onClick={() => setShowAdd(false)}
            />
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-elevated border border-border rounded-xl w-full max-w-sm p-6">
                <h3 className="font-display font-bold text-lg mb-4">Add Table</h3>
                <div className="space-y-3 mb-4">
                  <input
                    placeholder="Table number"
                    type="number"
                    className="input"
                    value={newTable.number}
                    onChange={e => setNewTable(p => ({ ...p, number: e.target.value }))}
                  />
                  <input
                    placeholder="Seat capacity"
                    type="number"
                    className="input"
                    value={newTable.capacity}
                    onChange={e => setNewTable(p => ({ ...p, capacity: e.target.value }))}
                  />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowAdd(false)} className="btn-ghost flex-1 justify-center">Cancel</button>
                  <button onClick={addTable} className="btn-primary flex-1 justify-center">Add Table</button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

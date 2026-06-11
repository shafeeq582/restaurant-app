'use client'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, X, TrendingUp, TrendingDown, DollarSign } from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import api from '@/lib/api'

interface Summary {
  total_revenue: number
  total_expenses: number
  profit: number
  orders_today: number
  revenue_today: number
}

interface Transaction {
  id: string
  order_id: string | null
  amount: number
  type: 'income' | 'expense'
  description: string | null
  date: string
}

export default function AccountingPage() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [showExpense, setShowExpense] = useState(false)
  const [expense, setExpense] = useState({ amount: '', description: '' })

  const load = async () => {
    const [s, t] = await Promise.all([
      api.get('/accounting/summary'),
      api.get('/accounting/transactions'),
    ])
    setSummary(s.data)
    setTransactions(t.data)
  }
  useEffect(() => { load() }, [])

  const addExpense = async () => {
    if (!expense.amount || !expense.description) return
    try {
      await api.post('/accounting/expense', { amount: +expense.amount, description: expense.description })
      await load()
      setShowExpense(false)
      setExpense({ amount: '', description: '' })
      toast.success('Expense recorded')
    } catch {
      toast.error('Failed to add expense')
    }
  }

  const stats = summary ? [
    { label: 'Total Revenue', value: `₹${Number(summary.total_revenue).toFixed(2)}`, icon: TrendingUp, color: 'text-success' },
    { label: 'Total Expenses', value: `₹${Number(summary.total_expenses).toFixed(2)}`, icon: TrendingDown, color: 'text-danger' },
    { label: 'Net Profit', value: `₹${Number(summary.profit).toFixed(2)}`, icon: DollarSign, color: summary.profit >= 0 ? 'text-accent' : 'text-danger' },
  ] : []

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold">Accounting</h1>
        <button onClick={() => setShowExpense(true)} className="btn-primary">
          <Plus size={14} /> Add Expense
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {stats.map((s, i) => {
          const Icon = s.icon
          return (
            <motion.div key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] uppercase tracking-wider text-text-secondary">{s.label}</p>
                <Icon size={14} className="text-text-secondary" />
              </div>
              <p className={`text-2xl font-semibold ${s.color}`}>{s.value}</p>
            </motion.div>
          )
        })}
      </div>

      {/* Transactions */}
      <div className="card p-0 overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h2 className="text-sm font-semibold text-text-primary">Transactions</h2>
        </div>
        {transactions.length === 0 ? (
          <p className="text-center text-text-secondary py-12 text-sm">No transactions yet</p>
        ) : (
          transactions.map((tx, i) => (
            <div key={tx.id} className={`flex items-center gap-4 px-5 h-14 ${i % 2 === 0 ? 'bg-surface' : 'bg-[#161616]'}`}>
              <div className={`w-1.5 h-6 rounded-full ${tx.type === 'income' ? 'bg-success' : 'bg-danger'}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-text-primary truncate">{tx.description || (tx.order_id ? `Order #${tx.order_id.slice(0, 8)}` : '—')}</p>
                <p className="text-xs text-text-secondary">{format(new Date(tx.date), 'MMM d, h:mm a')}</p>
              </div>
              <span className={`text-sm font-semibold ${tx.type === 'income' ? 'text-success' : 'text-danger'}`}>
                {tx.type === 'income' ? '+' : '-'}₹{Number(tx.amount).toFixed(2)}
              </span>
            </div>
          ))
        )}
      </div>

      <AnimatePresence>
        {showExpense && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/65 z-40" onClick={() => setShowExpense(false)} />
            <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} transition={{ duration: 0.18 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="bg-elevated border border-border rounded-xl w-full max-w-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-bold text-lg">Record Expense</h3>
                  <button onClick={() => setShowExpense(false)}><X size={18} className="text-text-secondary" /></button>
                </div>
                <div className="space-y-3 mb-4">
                  <input placeholder="Amount (₹)" type="number" className="input" value={expense.amount} onChange={e => setExpense(p => ({ ...p, amount: e.target.value }))} />
                  <input placeholder="Description" className="input" value={expense.description} onChange={e => setExpense(p => ({ ...p, description: e.target.value }))} />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowExpense(false)} className="btn-ghost flex-1 justify-center">Cancel</button>
                  <button onClick={addExpense} className="btn-primary flex-1 justify-center">Save</button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

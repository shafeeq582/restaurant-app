'use client'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, X, ChefHat, UserCog } from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'
import api from '@/lib/api'

interface StaffMember {
  id: string
  name: string
  email: string
  role: 'waiter' | 'chef'
  is_active: boolean
  created_at: string
}

export default function StaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'waiter' })

  const load = async () => {
    const { data } = await api.get('/staff/')
    setStaff(data)
  }
  useEffect(() => { load() }, [])

  const create = async () => {
    try {
      await api.post('/staff/', form)
      await load()
      setModal(false)
      setForm({ name: '', email: '', password: '', role: 'waiter' })
      toast.success('Staff member added')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to add staff')
    }
  }

  const remove = async (id: string) => {
    await api.delete(`/staff/${id}`)
    await load()
    toast.success('Staff member removed')
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold">Staff</h1>
        <button onClick={() => setModal(true)} className="btn-primary"><Plus size={14} /> Add Staff</button>
      </div>

      {staff.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-text-secondary text-sm">No staff members yet. Add your first waiter or chef.</p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          {staff.map((member, i) => (
            <motion.div key={member.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
              className={`flex items-center gap-4 px-5 h-16 ${i % 2 === 0 ? 'bg-surface' : 'bg-[#161616]'}`}
            >
              <div className="w-8 h-8 rounded-full bg-elevated border border-border flex items-center justify-center">
                {member.role === 'chef' ? <ChefHat size={14} className="text-accent" /> : <UserCog size={14} className="text-info" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text-primary">{member.name}</p>
                <p className="text-xs text-text-secondary">{member.email}</p>
              </div>
              <span className={`badge ${member.role === 'chef' ? 'bg-accent/15 text-accent' : 'bg-info/15 text-info'}`}>{member.role}</span>
              <span className="text-xs text-text-secondary">{format(new Date(member.created_at), 'MMM d, yyyy')}</span>
              <button onClick={() => remove(member.id)} className="p-1.5 text-text-secondary hover:text-danger transition-colors">
                <Trash2 size={13} />
              </button>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {modal && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/65 z-40" onClick={() => setModal(false)} />
            <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} transition={{ duration: 0.18 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="bg-elevated border border-border rounded-xl w-full max-w-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-bold text-lg">Add Staff Member</h3>
                  <button onClick={() => setModal(false)}><X size={18} className="text-text-secondary" /></button>
                </div>
                <div className="space-y-3 mb-4">
                  <input placeholder="Full name" className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
                  <input placeholder="Email" type="email" className="input" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
                  <input placeholder="Password" type="password" className="input" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
                  <select className="input" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                    <option value="waiter">Waiter</option>
                    <option value="chef">Chef</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setModal(false)} className="btn-ghost flex-1 justify-center">Cancel</button>
                  <button onClick={create} className="btn-primary flex-1 justify-center">Create</button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

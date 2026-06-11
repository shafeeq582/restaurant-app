'use client'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, UtensilsCrossed, Grid3x3, ShoppingBag,
  DollarSign, Users, LogOut, ChefHat
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { logout } from '@/lib/auth'

const ownerNav = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tables', label: 'Tables', icon: Grid3x3 },
  { href: '/menu', label: 'Menu', icon: UtensilsCrossed },
  { href: '/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/accounting', label: 'Accounting', icon: DollarSign },
  { href: '/staff', label: 'Staff', icon: Users },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!loading && !user) router.replace('/login')
    if (!loading && user?.role === 'waiter') router.replace('/waiter')
    if (!loading && user?.role === 'chef') router.replace('/chef')
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg">
        <div className="h-8 w-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[240px] flex-shrink-0 border-r border-border flex flex-col">
        <div className="px-6 py-5 border-b border-border">
          <span className="font-display text-xl font-bold text-text-primary">
            Table<span className="text-accent">Flow</span>
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {ownerNav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + '/')
            const Icon = item.icon
            return (
              <Link key={item.href} href={item.href}>
                <motion.div
                  className={`relative flex items-center gap-3 px-3 py-2 rounded text-sm transition-colors duration-150 ${
                    active
                      ? 'text-text-primary bg-elevated'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/50'
                  }`}
                  animate={{ x: active ? 0 : -4 }}
                  transition={{ duration: 0.15 }}
                >
                  {active && (
                    <motion.div
                      layoutId="sidebar-indicator"
                      className="absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-accent"
                    />
                  )}
                  <Icon size={16} className={active ? 'text-accent' : ''} />
                  {item.label}
                </motion.div>
              </Link>
            )
          })}
        </nav>

        <div className="px-3 py-4 border-t border-border">
          <div className="px-3 py-2 mb-1">
            <p className="text-xs text-text-secondary truncate">{user?.email}</p>
            <p className="text-xs text-accent capitalize">{user?.role}</p>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-3 px-3 py-2 w-full text-sm text-text-secondary hover:text-danger transition-colors duration-150 rounded"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="p-7"
        >
          {children}
        </motion.div>
      </main>
    </div>
  )
}

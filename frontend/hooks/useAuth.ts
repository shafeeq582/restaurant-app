'use client'
import { useState, useEffect, createContext, useContext } from 'react'
import { AuthUser, getMe } from '@/lib/auth'

interface AuthContext {
  user: AuthUser | null
  loading: boolean
  refetch: () => void
}

export function useAuth(): AuthContext {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const fetch = async () => {
    try {
      const me = await getMe()
      setUser(me)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetch() }, [])

  return { user, loading, refetch: fetch }
}

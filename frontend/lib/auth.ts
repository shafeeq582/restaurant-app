import api from './api'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'owner' | 'waiter' | 'chef'
  restaurant_id: string
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const { data } = await api.post('/auth/login', { email, password })
  localStorage.setItem('access_token', data.access_token)
  localStorage.setItem('refresh_token', data.refresh_token)
  const me = await getMe()
  return me
}

export async function register(payload: {
  name: string
  email: string
  password: string
  restaurant_name: string
  restaurant_address?: string
  restaurant_phone?: string
}): Promise<AuthUser> {
  const { data } = await api.post('/auth/register', payload)
  localStorage.setItem('access_token', data.access_token)
  localStorage.setItem('refresh_token', data.refresh_token)
  const me = await getMe()
  return me
}

export async function getMe(): Promise<AuthUser> {
  const { data } = await api.get('/auth/me')
  return data
}

export function logout() {
  localStorage.clear()
  window.location.href = '/login'
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('access_token')
}

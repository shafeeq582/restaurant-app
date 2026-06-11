'use client'
import { useEffect, useRef, useCallback } from 'react'

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000'

type WSEvent = {
  event: string
  data: Record<string, unknown>
}

type EventHandler = (data: Record<string, unknown>) => void

export function useWebSocket(
  restaurantId: string | null,
  handlers: Record<string, EventHandler>
) {
  const wsRef = useRef<WebSocket | null>(null)
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  const connect = useCallback(() => {
    if (!restaurantId) return
    const token = localStorage.getItem('access_token')
    const url = `${WS_URL}/ws/${restaurantId}${token ? `?token=${token}` : ''}`
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onmessage = (e) => {
      try {
        const msg: WSEvent = JSON.parse(e.data)
        const handler = handlersRef.current[msg.event]
        if (handler) handler(msg.data)
      } catch {}
    }

    ws.onclose = () => {
      // Reconnect after 3s
      setTimeout(connect, 3000)
    }

    // Heartbeat
    const ping = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) ws.send('ping')
    }, 25000)

    ws.onopen = () => {}

    return () => {
      clearInterval(ping)
      ws.close()
    }
  }, [restaurantId])

  useEffect(() => {
    const cleanup = connect()
    return () => {
      cleanup?.()
      wsRef.current?.close()
    }
  }, [connect])
}

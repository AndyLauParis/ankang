import { useEffect, useRef, useState } from 'react'

// WebSocket 消息类型
export type WSMessage = unknown

interface UseWebSocketOptions {
  // 自定义 WebSocket 地址，默认基于当前 location 推导
  url?: string
  // 自动重连间隔（毫秒）
  reconnectInterval?: number
}

/**
 * 自定义 WebSocket Hook
 * - 优先使用 VITE_WS_URL 环境变量（生产环境）
 * - 其次使用 VITE_API_BASE 推导（生产环境）
 * - 默认基于当前 location 推导（开发环境）
 * - 断线自动重连
 */
export function useWebSocket(options: UseWebSocketOptions = {}) {
  const deriveWsUrl = () => {
    if (import.meta.env.VITE_WS_URL) {
      return import.meta.env.VITE_WS_URL
    }
    if (import.meta.env.VITE_API_BASE) {
      const base = import.meta.env.VITE_API_BASE.replace(/\/api\/?$/, '')
      return base.replace('http://', 'ws://').replace('https://', 'wss://') + '/ws'
    }
    return `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`
  }

  const {
    url = deriveWsUrl(),
    reconnectInterval = 3000
  } = options

  const [message, setMessage] = useState<WSMessage>(null)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let closed = false

    const connect = () => {
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        if (closed) return
        setConnected(true)
      }

      ws.onmessage = (event) => {
        if (closed) return
        try {
          setMessage(JSON.parse(event.data))
        } catch {
          setMessage(event.data)
        }
      }

      ws.onclose = () => {
        if (closed) return
        setConnected(false)
        // 自动重连
        reconnectTimer.current = setTimeout(connect, reconnectInterval)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      closed = true
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [url, reconnectInterval])

  return { message, connected }
}

export default useWebSocket

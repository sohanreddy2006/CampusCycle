import { createContext, useContext, useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

function resolveSocketUrl() {
  const explicitUrl = import.meta.env.VITE_SOCKET_URL
  if (explicitUrl) return explicitUrl.replace(/\/+$/, '')

  const apiUrl = import.meta.env.VITE_API_URL
  if (!apiUrl) return '/'
  try {
    return new URL(apiUrl, window.location.origin).origin
  } catch {
    return '/'
  }
}

// Same-origin by default (Vite proxy in dev). Production builds use
// VITE_SOCKET_URL when set, otherwise the origin of VITE_API_URL.
const SOCKET_URL = resolveSocketUrl()

export function SocketProvider({ children }) {
  const { user } = useAuth()
  const [socket, setSocket] = useState(null)

  useEffect(() => {
    if (!user) {
      setSocket(null)
      return
    }
    const token = localStorage.getItem('token')
    if (!token) return

    const s = io(SOCKET_URL, { auth: { token } })
    setSocket(s)

    return () => {
      s.disconnect()
    }
  }, [user])

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>
}

export const useSocket = () => useContext(SocketContext)

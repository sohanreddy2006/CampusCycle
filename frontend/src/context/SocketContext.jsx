import { createContext, useContext, useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

// Netlify can't proxy WebSockets, so production connects to the API host directly
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '/'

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

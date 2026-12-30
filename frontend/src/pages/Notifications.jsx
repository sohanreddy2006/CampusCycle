import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CheckCheck, Trash2, MessageCircle, Tag, Clock, Package, LifeBuoy, Handshake, BadgeCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import ErrorState from '../components/common/ErrorState'
import { useSocket } from '../context/SocketContext'
import { formatDateTime } from '../utils/helpers'

function emitNotificationsChanged(unread) {
  window.dispatchEvent(new CustomEvent('notifications:changed', { detail: { unread } }))
}

function Notifications() {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const socket = useSocket()

  useEffect(() => {
    fetchNotifications()
  }, [])

  useEffect(() => {
    if (!socket) return
    const onNew = (n) => {
      setNotifications((prev) =>
        prev.some((x) => x._id === n._id) ? prev : [n, ...prev]
      )
      if (!n.read) setUnreadCount((prev) => prev + 1)
    }
    const onRead = (payload = {}) => {
      const { id, unread } = payload
      if (!id) return
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n))
      )
      if (typeof unread === 'number') setUnreadCount(unread)
    }
    const onReadAll = (payload = {}) => {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount(typeof payload.unread === 'number' ? payload.unread : 0)
    }
    const onDeleted = (payload = {}) => {
      const { id, unread } = payload
      if (!id) return
      setNotifications((prev) => prev.filter((n) => n._id !== id))
      if (typeof unread === 'number') setUnreadCount(unread)
    }
    socket.on('notification:new', onNew)
    socket.on('notification:read', onRead)
    socket.on('notification:read-all', onReadAll)
    socket.on('notification:deleted', onDeleted)
    return () => {
      socket.off('notification:new', onNew)
      socket.off('notification:read', onRead)
      socket.off('notification:read-all', onReadAll)
      socket.off('notification:deleted', onDeleted)
    }
  }, [socket])

  const fetchNotifications = async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await api.get('/notifications')
      setNotifications(res.data.notifications)
      setUnreadCount(res.data.unread)
    } catch (error) {
      console.error('Error fetching notifications:', error)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async (id) => {
    try {
      const res = await api.put(`/notifications/${id}/read`)
      const unread = res.data?.unread
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)))
      setUnreadCount((prev) => (typeof unread === 'number' ? unread : Math.max(0, prev - 1)))
      emitNotificationsChanged(unread)
    } catch (error) {
      toast.error('Failed to mark as read')
    }
  }

  const markAllAsRead = async () => {
    try {
      const res = await api.put('/notifications/read-all')
      const unread = typeof res.data?.unread === 'number' ? res.data.unread : 0
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount(unread)
      emitNotificationsChanged(unread)
      toast.success('All notifications marked as read')
    } catch (error) {
      toast.error('Failed to mark all as read')
    }
  }

  const deleteNotification = async (id) => {
    try {
      const res = await api.delete(`/notifications/${id}`)
      const unread = res.data?.unread
      const wasUnread = notifications.some((n) => n._id === id && !n.read)
      setNotifications((prev) => prev.filter((n) => n._id !== id))
      setUnreadCount((prev) => {
        if (typeof unread === 'number') return unread
        return wasUnread ? Math.max(0, prev - 1) : prev
      })
      emitNotificationsChanged(unread)
      toast.success('Notification deleted')
    } catch (error) {
      toast.error('Failed to delete notification')
    }
  }

  const getIcon = (type) => {
    switch (type) {
      case 'message':
        return <MessageCircle className="h-5 w-5 text-blue-600 dark:text-blue-400" />
      case 'reservation':
        return <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
      case 'tag_match':
        return <Tag className="h-5 w-5 text-purple-600 dark:text-purple-400" />
      case 'transaction':
        return <Package className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
      case 'ticket':
        return <LifeBuoy className="h-5 w-5 text-teal-600 dark:text-teal-400" />
      case 'match':
        return <Handshake className="h-5 w-5 text-primary-600 dark:text-primary-400" />
      case 'verification':
        return <BadgeCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
      default:
        return <Bell className="h-5 w-5 text-stone-500 dark:text-stone-400" />
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-8 px-4 space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="neo-card h-20 animate-pulse" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Notifications</h1>
        <ErrorState
          title="Could not load notifications"
          message="Check your connection and try again."
          onRetry={fetchNotifications}
        />
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Notifications</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllAsRead} className="neo-btn-secondary px-3.5 py-2 text-xs">
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        )}
      </div>

      {notifications.length > 0 ? (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <div
              key={notification._id}
              className={`neo-card p-4 flex items-start gap-4 ${
                !notification.read ? 'bg-primary-50 dark:bg-primary-950/30' : ''
              }`}
            >
              <div className="w-10 h-10 rounded-lg border-2 border-stone-900 bg-stone-100 flex items-center justify-center flex-shrink-0 dark:bg-stone-800 dark:border-stone-600">
                {getIcon(notification.type)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-stone-900 dark:text-stone-100">{notification.title}</h3>
                    <p className="text-sm text-stone-600 mt-0.5 dark:text-stone-300">{notification.message}</p>
                  </div>
                  {!notification.read && (
                    <span className="w-2.5 h-2.5 bg-primary-600 rounded-full flex-shrink-0 mt-1.5" />
                  )}
                </div>

                <div className="flex items-center gap-3 mt-2 text-xs">
                  <span className="text-stone-400 dark:text-stone-500">
                    {formatDateTime(notification.createdAt)}
                  </span>
                  {notification.link && (
                    <Link
                      to={notification.link}
                      onClick={() => markAsRead(notification._id)}
                      className="text-primary-600 hover:underline font-semibold dark:text-primary-400"
                    >
                      View
                    </Link>
                  )}
                  {!notification.read && (
                    <button
                      onClick={() => markAsRead(notification._id)}
                      className="text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>

              <button
                onClick={() => deleteNotification(notification._id)}
                className="flex-shrink-0 p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 dark:text-stone-500 dark:hover:bg-red-900/20"
                aria-label="Delete notification"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="neo-card text-center py-16 space-y-2">
          <Bell className="h-14 w-14 text-stone-300 mx-auto dark:text-stone-600" />
          <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">No notifications</h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">You're all caught up!</p>
        </div>
      )}
    </div>
  )
}

export default Notifications

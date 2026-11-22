'use client'
import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, Bell, User, Settings, LogOut, ChevronDown, Menu, AlertTriangle, CheckCheck, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { signOut } from 'next-auth/react'
import ThemeSwitch from '@/app/switch'
import { getLatestSyncFailureInfo, getSyncQueueSummary } from '@/lib/pos/syncEngine'

const TopBar = ({ user, slug, store, notifications = [], onMenuClick = () => {}, isMenuOpen = false }) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [readNotificationIds, setReadNotificationIds] = useState([])
  const [notificationsReady, setNotificationsReady] = useState(false)
  const [syncSummary, setSyncSummary] = useState(null)
  const [latestSyncFailure, setLatestSyncFailure] = useState(null)
  const [syncStatusUnavailable, setSyncStatusUnavailable] = useState(false)
  const profileRef = useRef(null)
  const notificationRef = useRef(null)
  const router = useRouter()
  const notificationStorageKey = `marketbook:read-dashboard-notifications:${user?.id || 'user'}:${slug}`

  const syncNotifications = []
  if (syncSummary?.failed > 0) {
    syncNotifications.push({
      id: `sync-failed-${latestSyncFailure?.transactionId || syncSummary.failed}-${latestSyncFailure?.updatedAt || ''}`,
      title: 'Offline sale sync failed',
      message: `${syncSummary.failed} sale${syncSummary.failed === 1 ? '' : 's'} need attention${latestSyncFailure?.lastError ? `: ${latestSyncFailure.lastError}` : '.'}`,
      href: `/${slug}/dashboard/orders`,
      severity: 'critical',
    })
  }
  const unsyncedCount = (syncSummary?.pending || 0) + (syncSummary?.syncing || 0)
  if (unsyncedCount > 0) {
    syncNotifications.push({
      id: `sync-pending-${unsyncedCount}`,
      title: 'Offline sales waiting to sync',
      message: `${unsyncedCount} sale${unsyncedCount === 1 ? '' : 's'} will sync when the connection is available.`,
      href: `/${slug}/dashboard/orders`,
      severity: 'warning',
    })
  }
  if (syncStatusUnavailable) {
    syncNotifications.push({
      id: 'sync-status-unavailable',
      title: 'Sync status unavailable',
      message: 'Could not read this device’s offline sync queue.',
      href: `/${slug}/dashboard/orders`,
      severity: 'warning',
    })
  }

  const allNotifications = [...notifications, ...syncNotifications].sort((a, b) => {
    const severityRank = { critical: 0, warning: 1, info: 2 }
    return (severityRank[a.severity] ?? 2) - (severityRank[b.severity] ?? 2)
  })
  const notificationCount = notificationsReady
    ? allNotifications.filter((item) => !readNotificationIds.includes(item.id)).length
    : 0

  const markNotificationsRead = (ids = allNotifications.map((item) => item.id)) => {
    const nextReadIds = Array.from(new Set([...readNotificationIds, ...ids]))
    setReadNotificationIds(nextReadIds)
    try {
      localStorage.setItem(notificationStorageKey, JSON.stringify(nextReadIds))
    } catch (error) {
      console.error('Unable to save notification read state:', error)
    }
  }

  const openNotifications = () => {
    if (!isNotificationsOpen) markNotificationsRead()
    setIsNotificationsOpen(!isNotificationsOpen)
    setIsProfileOpen(false)
  }

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setIsProfileOpen(false)
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setIsNotificationsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    try {
      const savedIds = JSON.parse(localStorage.getItem(notificationStorageKey) || '[]')
      setReadNotificationIds(Array.isArray(savedIds) ? savedIds : [])
    } catch (error) {
      console.error('Unable to load notification read state:', error)
      setReadNotificationIds([])
    } finally {
      setNotificationsReady(true)
    }
  }, [notificationStorageKey])

  useEffect(() => {
    if (!window.indexedDB) {
      setSyncStatusUnavailable(true)
      return undefined
    }

    let isMounted = true
    const refreshSyncStatus = async () => {
      try {
        const [summary, failure] = await Promise.all([
          getSyncQueueSummary(slug),
          getLatestSyncFailureInfo(slug),
        ])
        if (isMounted) {
          setSyncSummary(summary)
          setLatestSyncFailure(failure)
          setSyncStatusUnavailable(false)
        }
      } catch (error) {
        console.error('Unable to load offline sync notifications:', error)
        if (isMounted) setSyncStatusUnavailable(true)
      }
    }

    void refreshSyncStatus()
    const intervalId = window.setInterval(refreshSyncStatus, 30000)
    window.addEventListener('online', refreshSyncStatus)
    return () => {
      isMounted = false
      window.clearInterval(intervalId)
      window.removeEventListener('online', refreshSyncStatus)
    }
  }, [slug])

  const handleSearch = (e) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      // Implement search functionality
      console.log('Searching for:', searchQuery)
    }
  }

  const handleLogout = async () => {
    await signOut({ callbackUrl: '/login' })
  }

  const handleSettings = () => {
    router.push(`/${slug}/settings`)
    setIsProfileOpen(false)
  }

  return (
    <header className="sticky top-0 z-20 min-w-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm">
      <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-4 sm:py-4 lg:px-6">
        <button
          type="button"
          onClick={onMenuClick}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 md:hidden"
          aria-label="Open dashboard navigation"
          aria-haspopup="true"
          aria-expanded={isMenuOpen}
          aria-controls="dashboard-sidebar"
        >
          <Menu size={22} />
        </button>
        {/* Search Bar */}
        {/* <div className="flex-1 max-w-2xl">
          <form onSubmit={handleSearch} className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500" size={20} />
            <input
              type="text"
              placeholder="Search products, orders, customers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 dark:text-white dark:placeholder-gray-400"
            />
          </form>
        </div> */}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
          <h2 className="max-w-full truncate bg-gray-100 px-2 py-2 text-base font-semibold text-gray-800 dark:bg-gray-700 dark:text-gray-200 sm:px-4 sm:text-lg lg:text-2xl">{store?.name || slug}</h2>
          </div>
          </div> 

        {/* Right Side Actions */}
        <div className="ml-1 flex shrink-0 items-center gap-1 sm:ml-2 sm:gap-2 lg:ml-4 lg:gap-4">
          {/* Theme Switcher */}
          <button
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 lg:min-h-0 lg:min-w-0"
            aria-label="Toggle theme"
          >
            <ThemeSwitch />
          </button>

          {/* Notifications */}
          <div className="relative" ref={notificationRef}>
            <button
              type="button"
              onClick={openNotifications}
              className="relative flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 lg:min-h-0 lg:min-w-0"
              aria-label={notificationCount > 0 ? `Notifications, ${notificationCount} unread` : 'Notifications'}
              aria-haspopup="dialog"
              aria-expanded={isNotificationsOpen}
              aria-controls="dashboard-notifications"
            >
              <Bell size={22} />
              {notificationCount > 0 && (
                <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                  {notificationCount > 9 ? '9+' : notificationCount}
                </span>
              )}
            </button>
            {isNotificationsOpen && (
              <div
                id="dashboard-notifications"
                role="dialog"
                aria-label="Notifications"
                className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-800"
              >
                <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
                  <div>
                    <h2 className="font-semibold text-gray-900 dark:text-white">Notifications</h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {notificationCount ? `${notificationCount} unread alert${notificationCount === 1 ? '' : 's'}` : 'You’re all caught up'}
                    </p>
                  </div>
                  {allNotifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => markNotificationsRead()}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-gray-700"
                    >
                      <CheckCheck size={15} />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-[min(70vh,28rem)] overflow-y-auto p-2">
                  {allNotifications.length > 0 ? (
                    allNotifications.slice(0, 15).map((notification) => {
                      const isUnread = !readNotificationIds.includes(notification.id)
                      const severityClass = notification.severity === 'critical'
                        ? 'text-red-700 dark:text-red-300'
                        : 'text-amber-700 dark:text-amber-300'
                      const Icon = notification.id.startsWith('sync-') ? RefreshCw : AlertTriangle

                      return (
                        <Link
                          key={notification.id}
                          href={notification.href}
                          onClick={() => {
                            markNotificationsRead([notification.id])
                            setIsNotificationsOpen(false)
                          }}
                          className={`flex gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 ${isUnread ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''}`}
                        >
                          <span className={`mt-0.5 shrink-0 ${severityClass}`}>
                            <Icon size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{notification.title}</span>
                              {isUnread && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
                            </span>
                            <span className="mt-1 block break-words text-xs leading-5 text-gray-600 dark:text-gray-300">
                              {notification.message}
                            </span>
                          </span>
                        </Link>
                      )
                    })
                  ) : (
                    <div className="px-4 py-8 text-center">
                      <Bell className="mx-auto mb-2 text-gray-400 dark:text-gray-500" size={24} />
                      <p className="text-sm text-gray-600 dark:text-gray-300">No active alerts for this store.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => {
                setIsProfileOpen(!isProfileOpen)
                setIsNotificationsOpen(false)
              }}
              className="flex min-h-11 items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-gray-100 sm:gap-3 sm:p-2"
            >
              <div className="w-9 h-9 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                {user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="hidden text-left lg:block">
                <div className="text-sm font-medium text-gray-700">
                  {user?.name || 'User'}
                </div>
                <div className="text-xs text-gray-500">
                  {user?.email}
                </div>
              </div>
              <ChevronDown
                size={16}
                className={cn(
                  'text-gray-500 transition-transform',
                  isProfileOpen && 'rotate-180'
                )}
              />
            </button>

            {/* Dropdown Menu */}
            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-1.5rem)] rounded-lg border border-gray-200 bg-white py-2 shadow-lg">
                <div className="px-4 py-3 border-b border-gray-100">
                  <div className="text-sm font-medium text-gray-900">
                    {user?.name || 'User'}
                  </div>
                  <div className="mt-1 break-words text-xs text-gray-500">
                    {user?.email}
                  </div>
                </div>

                <button
                  onClick={handleSettings}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <Settings size={18} />
                  <span>Settings</span>
                </button>

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut size={18} />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export default TopBar
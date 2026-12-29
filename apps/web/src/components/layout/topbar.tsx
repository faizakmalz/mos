'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useRef, useState, useEffect } from 'react'
import { Bell, Search, Settings, User, LogOut, Menu, CheckCheck } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { useAuthStore } from '@/stores/auth.store'
import { useLogout } from '@/hooks/use-auth'
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/hooks/use-notifications'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { cn, formatDate } from '@/lib/utils'

const pageTitles: Record<string, string> = {
  '/dashboard': 'Ringkasan',
  '/home': 'Memuat Ruang Kerja',
  '/tasks': 'Tugas',
  '/projects': 'Proyek',
  '/finance': 'Keuangan & RAB',
  '/docs/personal': 'Dokumen Saya',
  '/docs': 'Dokumen',
  '/notes/personal': 'Catatan Saya',
  '/notes': 'Catatan',
  '/members': 'Tim & Anggota',
  '/people': 'Tim & Progres',
  '/teams': 'Divisi',
  '/goals': 'Target',
  '/timeline': 'Jadwal',
  '/roles': 'Peran & Akses',
  '/organization': 'Organisasi',
  '/workflows': 'Alur Kerja',
  '/ai': 'Asisten AI',
  '/settings': 'Pengaturan',
}

export function Topbar({ onMenuClick }: { onMenuClick?: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  const { data: notifData } = useNotifications({ limit: 20 })
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()
  const unreadCount = notifData?.unreadCount ?? 0
  const notifications = notifData?.items ?? []

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const title =
    Object.entries(pageTitles).find(
      ([path]) => pathname === path || (path !== '/dashboard' && pathname.startsWith(path)),
    )?.[1] ?? 'ManagementOS'

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
            aria-label="Buka navigasi"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <h1 className="truncate text-lg font-semibold">{title}</h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <ThemeToggle compact />
        <button
          className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          aria-label="Cari"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Live In-App Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            aria-label="Notifikasi"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span
                data-testid="notification-badge"
                className="absolute -right-0.5 -top-0.5 inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 z-30 w-80 sm:w-96 rounded-lg border bg-popover shadow-lg overflow-hidden">
              <div className="flex items-center justify-between border-b px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Notifikasi</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                      {unreadCount} baru
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllRead.mutate()}
                    disabled={markAllRead.isPending}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Tandai dibaca
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y">
                {notifications.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                    Belum ada notifikasi. Perubahan status tugas atau pengajuan review akan muncul di sini.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.isRead) markRead.mutate(n.id)
                        setNotifOpen(false)
                        if (n.entityType === 'task' && n.projectId) {
                          router.push(`/tasks?taskId=${n.entityId}&projectId=${n.projectId}`)
                        } else if (n.projectId) {
                          router.push(`/projects/${n.projectId}`)
                        }
                      }}
                      className={cn(
                        'w-full text-left px-3.5 py-2.5 transition-colors hover:bg-accent/60 flex items-start gap-2.5',
                        !n.isRead && 'bg-primary/[0.04]',
                      )}
                    >
                      <span
                        className={cn(
                          'mt-1.5 h-2 w-2 rounded-full shrink-0',
                          n.isRead ? 'bg-transparent' : 'bg-primary',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-xs leading-snug', !n.isRead ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground')}>
                          {n.title}
                        </p>
                        {n.body && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                            {n.body}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-muted-foreground/80">
                          {formatDate(n.createdAt)}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
        <div className="relative" ref={menuRef}>
          <button onClick={() => setMenuOpen((v) => !v)} aria-label="Menu akun">
            <Avatar name={user?.name} src={user?.avatarUrl} size="sm" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-12 z-20 w-56 rounded-lg border bg-popover p-1 shadow-lg">
              <div className="border-b px-3 py-2">
                <p className="truncate text-sm font-medium">{user?.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email ?? ''}</p>
              </div>
              <Link
                href="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent"
              >
                <Settings className="h-4 w-4" /> Pengaturan
              </Link>
              <Link
                href="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent"
              >
                <User className="h-4 w-4" /> Profil
              </Link>
              <button
                onClick={() => logout.mutate()}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-destructive hover:bg-accent"
              >
                <LogOut className="h-4 w-4" /> Keluar
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

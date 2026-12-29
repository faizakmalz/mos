'use client'
import { useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { useIsFetching } from '@tanstack/react-query'
import { Spinner } from '@/components/ui/spinner'
import { useNavigationStore } from '@/stores/navigation.store'

/**
 * Synchronized route & data loading indicator:
 * - Starts on internal link click
 * - Stays active across RSC/Suspense (`rscLoading` from RouteSegmentPending)
 * - Settles only after pathname commits, Suspense unmounts, and active route fetches complete
 */
export function NavigationProgress() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isFetching = useIsFetching()
  const { navigating, rscLoading, startPath, startNavigation, stopNavigation } = useNavigationStore()
  const [settlingData, setSettlingData] = useState(false)

  const routeKey = `${pathname}?${searchParams?.toString() ?? ''}`

  // Only finish route navigation once URL changed, RSC Suspense fallback unmounted,
  // and a brief settle window passed so chained renders don't flicker prematurely.
  useEffect(() => {
    if (!navigating || rscLoading) return
    if (startPath && startPath === pathname) return
    const timer = setTimeout(() => {
      stopNavigation()
      setSettlingData(true)
    }, 60)
    return () => clearTimeout(timer)
  }, [navigating, rscLoading, startPath, pathname, routeKey, stopNavigation])

  // Clear post-navigation data progress bar once active React Query fetches settle
  useEffect(() => {
    if (!settlingData) return
    if (isFetching === 0) {
      const t = setTimeout(() => setSettlingData(false), 120)
      return () => clearTimeout(t)
    }
    const maxWait = setTimeout(() => setSettlingData(false), 5000)
    return () => clearTimeout(maxWait)
  }, [settlingData, isFetching])

  // Safety timeout if a navigation is cancelled or fails externally
  useEffect(() => {
    if (!navigating) return
    const timer = setTimeout(() => stopNavigation(), 12000)
    return () => clearTimeout(timer)
  }, [navigating, stopNavigation])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return
      }
      const target = e.target as HTMLElement | null
      const anchor = target?.closest('a')
      if (!anchor) return
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:')) {
        return
      }
      const targetPath = href.split('?')[0]
      if (targetPath && targetPath !== pathname) {
        startNavigation(pathname)
      }
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [pathname, startNavigation])

  const isRouteActive = navigating || rscLoading
  const showBar = isRouteActive || (settlingData && isFetching > 0)

  if (!showBar) return null

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-primary/20 pointer-events-none">
        <div className="h-full w-1/2 animate-pulse bg-primary" />
      </div>
      {isRouteActive && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border bg-background/95 px-3 py-1.5 text-xs font-medium shadow-md backdrop-blur-sm pointer-events-none">
          <Spinner size="sm" />
          <span>Memuat halaman...</span>
        </div>
      )}
    </>
  )
}

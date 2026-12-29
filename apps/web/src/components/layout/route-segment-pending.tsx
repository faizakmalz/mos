'use client'
import { useLayoutEffect } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { useNavigationStore } from '@/stores/navigation.store'

/**
 * Mounted inside Next.js `loading.tsx` Suspense fallbacks so `NavigationProgress`
 * knows the target RSC/chunk segment is still streaming and keeps loading state active
 * until the actual page component mounts and unmounts this fallback.
 */
export function RouteSegmentPending({ label = 'Memuat halaman...' }: { label?: string }) {
  const setRscLoading = useNavigationStore((s) => s.setRscLoading)

  useLayoutEffect(() => {
    setRscLoading(true)
    return () => setRscLoading(false)
  }, [setRscLoading])

  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3">
      <Spinner size="lg" />
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

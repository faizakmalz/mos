import { RouteSegmentPending } from '@/components/layout/route-segment-pending'

export default function RootLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <RouteSegmentPending label="Memuat..." />
    </div>
  )
}

'use client'
import { useState } from 'react'
import { useEntityActivity } from '@/hooks/use-dashboard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { formatDate } from '@/lib/utils'

const eventLabel: Record<string, string> = {
  'task.created': 'created task',
  'task.updated': 'updated task',
  'task.status_changed': 'changed task status',
  'task.deleted': 'deleted task',
  'task.commented': 'commented on task',
  'project.updated': 'updated project',
  'project.status_changed': 'changed project status',
  'project.member_added': 'added member',
  'project.member_removed': 'removed member',
}

export function ProjectActivity({ projectId }: { projectId: string }) {
  const [limit, setLimit] = useState(10)
  const { data, isLoading } = useEntityActivity('project', projectId, { limit })

  if (isLoading) return <div className="flex justify-center py-8"><Spinner /></div>

  const items = data?.items ?? []
  const hasMore = (data?.total ?? 0) > items.length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Project Updates</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No updates yet</p>
        ) : (
          <div className="space-y-3">
            {items.map((a) => (
              <div key={a.id} className="flex items-start gap-3">
                <div className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm capitalize">
                    <span className="font-medium">{a.entityType}</span>{' '}
                    {eventLabel[a.event] ?? a.event.replace(/_/g, ' ')}
                  </p>
                  {typeof (a.payload as any)?.title === 'string' && (
                    <p className="text-xs text-muted-foreground truncate">{(a.payload as any).title}</p>
                  )}
                  <p className="text-xs text-muted-foreground">{formatDate(a.createdAt)}</p>
                </div>
              </div>
            ))}
            {hasMore && (
              <Button variant="outline" size="sm" className="w-full" onClick={() => setLimit(limit + 10)}>
                Load more
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
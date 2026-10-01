import * as React from 'react'
import { cn } from '@/lib/utils'
import { Avatar } from './avatar'

export interface AvatarGroupItem {
  src?: string | null
  name?: string
  id?: string
}

export interface AvatarGroupProps {
  items: AvatarGroupItem[]
  max?: number
  size?: 'xs' | 'sm' | 'md'
  className?: string
}

/**
 * Overlapping stack of avatars (assignees/reviewers). Collapses overflow
 * into a "+N" counter. Each avatar has a tooltip via title.
 */
export function AvatarGroup({ items, max = 3, size = 'xs', className }: AvatarGroupProps) {
  const visible = items.slice(0, max)
  const overflow = items.length - visible.length

  return (
    <div className={cn('flex items-center -space-x-1.5', className)}>
      {visible.map((item, i) => (
        <span key={item.id ?? i} title={item.name}>
          <Avatar src={item.src} name={item.name} size={size} className="ring-2 ring-background" />
        </span>
      ))}
      {overflow > 0 && (
        <span
          title={`${overflow} more`}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground ring-2 ring-background"
        >
          +{overflow}
        </span>
      )}
    </div>
  )
}
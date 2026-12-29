'use client'
import React from 'react'
import { cn } from '@/lib/utils'

export type TabsVariant = 'pill' | 'underline'

interface TabsContextValue {
  value: string
  onValueChange: (value: string) => void
}
const TabsContext = React.createContext<TabsContextValue>({ value: '', onValueChange: () => {} })
const TabsListVariantContext = React.createContext<TabsVariant>('pill')

export function Tabs({
  value,
  onValueChange,
  children,
  className,
}: {
  value: string
  onValueChange: (value: string) => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  )
}

export function TabsList({
  children,
  className,
  variant = 'pill',
}: {
  children: React.ReactNode
  className?: string
  variant?: TabsVariant
}) {
  return (
    <TabsListVariantContext.Provider value={variant}>
      <div
        role="tablist"
        className={cn(
          variant === 'underline'
            ? 'flex items-center gap-4 border-b border-border bg-transparent p-0'
            : 'inline-flex items-center gap-1 rounded-lg border bg-muted p-1',
          className,
        )}
      >
        {children}
      </div>
    </TabsListVariantContext.Provider>
  )
}

export function TabsTrigger({
  value,
  children,
  className,
}: {
  value: string
  children: React.ReactNode
  className?: string
}) {
  const { value: active, onValueChange } = React.useContext(TabsContext)
  const variant = React.useContext(TabsListVariantContext)
  const isActive = active === value
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={() => onValueChange(value)}
      className={cn(
        variant === 'underline'
          ? cn(
              '-mb-px inline-flex items-center whitespace-nowrap border-b-2 px-1.5 py-2.5 text-sm transition-colors',
              isActive
                ? 'border-primary text-foreground font-medium'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
            )
          : cn(
              'rounded-md px-3 py-1.5 text-sm transition-colors',
              isActive ? 'bg-background text-foreground shadow-sm font-medium' : 'text-muted-foreground hover:text-foreground',
            ),
        className,
      )}
    >
      {children}
    </button>
  )
}

export function TabsContent({
  value,
  children,
  className,
}: {
  value: string
  children: React.ReactNode
  className?: string
}) {
  const { value: active } = React.useContext(TabsContext)
  if (active !== value) return null
  return <div className={className}>{children}</div>
}
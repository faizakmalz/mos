'use client'

import React from 'react'
import { QueryProvider } from './query-provider'
import { ThemeProvider } from './theme-provider'

/**
 * Root providers composition.
 * Order matters: ThemeProvider → QueryProvider → children.
 * Import this in the root layout.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <QueryProvider>
        {children}
      </QueryProvider>
    </ThemeProvider>
  )
}

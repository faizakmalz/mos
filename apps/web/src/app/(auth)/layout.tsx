import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sign in',
}

/**
 * Auth layout — centered, no sidebar.
 * Per docs routing: protected vs public route separation.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40">
      <div className="w-full max-w-md px-4">
        {children}
      </div>
    </div>
  )
}

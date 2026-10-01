import { redirect } from 'next/navigation'

/**
 * Root page — redirect to login.
 * Authenticated users are redirected by middleware to their workspace.
 */
export default function RootPage() {
  redirect('/login')
}

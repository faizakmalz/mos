'use client'
import { useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { membersApi } from '@/lib/api/members'
import { useAuthStore } from '@/stores/auth.store'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { getApiErrorMessage } from '@/lib/api/error'

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>()
  const { isAuthenticated } = useAuthStore()
  const queryClient = useQueryClient()
  const router = useRouter()
  const startedRef = useRef(false)

  const accept = useMutation({
    mutationFn: () => membersApi.acceptInvitation(token).then((r) => r.data.data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      router.push('/home')
    },
  })

  useEffect(() => {
    if (isAuthenticated && token && !startedRef.current) {
      startedRef.current = true
      accept.mutate()
    }
  }, [isAuthenticated, token, accept])

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-sm mx-4">
          <CardContent className="pt-6 text-center space-y-4">
            <p className="font-medium">You&apos;ve been invited to join a workspace</p>
            <p className="text-sm text-muted-foreground">Sign in or create an account to accept</p>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => router.push(`/login?callbackUrl=/invite/${token}`)}>Sign in</Button>
              <Button onClick={() => router.push(`/register?callbackUrl=/invite/${token}`)}>Create account</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <Card className="w-full max-w-sm mx-4">
        <CardContent className="pt-6 text-center space-y-4">
          {accept.isPending && <><Spinner className="mx-auto" /><p className="text-sm">Accepting invitation...</p></>}
          {accept.isError && (
            <>
              <p className="text-sm text-destructive">{getApiErrorMessage(accept.error)}</p>
              <Button variant="outline" onClick={() => router.push('/dashboard')}>Go to Dashboard</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

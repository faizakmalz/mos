'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useMe } from '@/hooks/use-auth'
import { useMyContext, useTeams } from '@/hooks/use-members'
import { useProjects } from '@/hooks/use-projects'
import { useWorkspaceMembers } from '@/hooks/use-workspace'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { Spinner } from '@/components/ui/spinner'

/**
 * Smart Default Landing Resolver (/home):
 * Routes each user directly to the workspace view aligned with their role:
 *   - Owner / Admin -> /dashboard (Ringkasan eksekutif)
 *   - Finance / QS -> /finance (Rekap RAB & Termin Lintas Proyek)
 *   - Team Lead -> /tasks?pov=team&scope=review (Antrean persetujuan & tim)
 *   - Executor (Drafter / Designer / Dev) -> /projects/[id] if 1 active project, else /tasks?pov=team
 */
export default function SmartLandingPage() {
  const router = useRouter()
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id ?? '')
  const { data: me, isLoading: meLoading } = useMe()
  const { data: wsMembers, isLoading: wsMembersLoading } = useWorkspaceMembers(workspaceId)
  const { data: myCtx, isLoading: ctxLoading } = useMyContext()
  const { data: teams, isLoading: teamsLoading } = useTeams()
  const { data: projects, isLoading: projectsLoading } = useProjects()

  useEffect(() => {
    if (
      !workspaceId ||
      meLoading ||
      wsMembersLoading ||
      ctxLoading ||
      teamsLoading ||
      projectsLoading
    ) {
      return
    }

    const wsMember = (wsMembers ?? []).find((m) => m.userId === me?.id)
    const isWsAdmin = wsMember?.role === 'owner' || wsMember?.role === 'admin'
    const myRoleNames = (myCtx?.roles ?? []).map((r) => r.name.toLowerCase())
    const myPerms = myCtx?.permissions ?? []

    const hasAdminRbac =
      myPerms.includes('workspace.settings') ||
      myRoleNames.some(
        (n) =>
          n.includes('owner') ||
          n.includes('admin') ||
          n.includes('direktur') ||
          n.includes('principal'),
      )
    if (isWsAdmin || hasAdminRbac) {
      router.replace('/dashboard')
      return
    }

    const isFinanceRole = myRoleNames.some(
      (n) =>
        n.includes('finance') ||
        n.includes('keuangan') ||
        n.includes('estimator') ||
        n.includes('akuntan') ||
        n === 'qs',
    )
    if (isFinanceRole) {
      router.replace('/finance')
      return
    }

    const isTeamLead = Boolean(
      myCtx?.memberId && (teams ?? []).some((t) => t.leadMemberId === myCtx.memberId),
    )
    if (isTeamLead) {
      router.replace('/tasks?pov=team&scope=review')
      return
    }

    const activeProjects = (projects ?? []).filter(
      (p) => p.status !== 'archived' && p.status !== 'cancelled' && p.status !== 'completed',
    )
    if (activeProjects.length === 1) {
      router.replace(`/projects/${activeProjects[0].id}`)
      return
    }

    router.replace('/tasks?pov=team')
  }, [
    workspaceId,
    me,
    wsMembers,
    myCtx,
    teams,
    projects,
    meLoading,
    wsMembersLoading,
    ctxLoading,
    teamsLoading,
    projectsLoading,
    router,
  ])

  return (
    <div className="flex h-64 flex-col items-center justify-center gap-3">
      <Spinner size="lg" />
      <p className="text-xs text-muted-foreground">Menyiapkan ruang kerja Anda...</p>
    </div>
  )
}

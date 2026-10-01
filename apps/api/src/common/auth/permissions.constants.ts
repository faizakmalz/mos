export const PERMISSIONS = {
  workspace: {
    create: 'workspace.create',
    read: 'workspace.read',
    update: 'workspace.update',
    delete: 'workspace.delete',
    settings: 'workspace.settings',
  },
  organization: {
    create: 'organization.create',
    read: 'organization.read',
    update: 'organization.update',
    delete: 'organization.delete',
    archive: 'organization.archive',
  },
  team: {
    create: 'team.create',
    read: 'team.read',
    update: 'team.update',
    delete: 'team.delete',
    archive: 'team.archive',
    member_add: 'team.member_add',
    member_remove: 'team.member_remove',
  },
  member: {
    invite: 'member.invite',
    read: 'member.read',
    update: 'member.update',
    suspend: 'member.suspend',
    remove: 'member.remove',
    role_assign: 'member.role_assign',
  },
  role: {
    create: 'role.create',
    read: 'role.read',
    update: 'role.update',
    delete: 'role.delete',
  },
  project: {
    create: 'project.create',
    read: 'project.read',
    update: 'project.update',
    delete: 'project.delete',
    archive: 'project.archive',
    status_change: 'project.status_change',
    member_add: 'project.member_add',
    member_remove: 'project.member_remove',
  },
  task: {
    create: 'task.create',
    read: 'task.read',
    update: 'task.update',
    delete: 'task.delete',
    move: 'task.move',
    status_change: 'task.status_change',
  },
  comment: {
    create: 'comment.create',
    read: 'comment.read',
    update: 'comment.update',
    delete: 'comment.delete',
  },
  goal: {
    create: 'goal.create',
    read: 'goal.read',
    update: 'goal.update',
    delete: 'goal.delete',
    progress_update: 'goal.progress_update',
    complete: 'goal.complete',
    cancel: 'goal.cancel',
  },
  workflow: {
    create: 'workflow.create',
    read: 'workflow.read',
    update: 'workflow.update',
    delete: 'workflow.delete',
  },
  timeline: {
    create: 'timeline.create',
    read: 'timeline.read',
    update: 'timeline.update',
    delete: 'timeline.delete',
  },
  dashboard: {
    read: 'dashboard.read',
    metrics: 'dashboard.metrics',
  },
  activity: {
    read: 'activity.read',
  },
  note: {
    create: 'note.create',
    read: 'note.read',
    update: 'note.update',
    delete: 'note.delete',
  },
  docs: {
    create: 'docs.create',
    read: 'docs.read',
    update: 'docs.update',
    delete: 'docs.delete',
  },
} as const

export type PermissionKey =
  | (typeof PERMISSIONS)[keyof typeof PERMISSIONS][keyof (typeof PERMISSIONS)[keyof typeof PERMISSIONS]]
  | (string & {})

export const ALL_PERMISSIONS: string[] = Object.values(PERMISSIONS).flatMap((resource) =>
  Object.values(resource),
)

export const OWNER_ROLE_PERMISSIONS: string[] = ALL_PERMISSIONS

export const ADMIN_ROLE_PERMISSIONS: string[] = ALL_PERMISSIONS.filter(
  (p) => !p.startsWith('workspace.') || p === 'workspace.read' || p === 'workspace.settings',
)

export const MEMBER_ROLE_PERMISSIONS: string[] = [
  PERMISSIONS.workspace.read,
  PERMISSIONS.organization.read,
  PERMISSIONS.team.read,
  PERMISSIONS.member.read,
  PERMISSIONS.role.read,
  PERMISSIONS.project.create,
  PERMISSIONS.project.read,
  PERMISSIONS.project.update,
  PERMISSIONS.project.member_add,
  PERMISSIONS.project.member_remove,
  PERMISSIONS.task.create,
  PERMISSIONS.task.read,
  PERMISSIONS.task.update,
  PERMISSIONS.task.move,
  PERMISSIONS.task.status_change,
  PERMISSIONS.comment.create,
  PERMISSIONS.comment.read,
  PERMISSIONS.comment.update,
  PERMISSIONS.comment.delete,
  PERMISSIONS.goal.create,
  PERMISSIONS.goal.read,
  PERMISSIONS.goal.update,
  PERMISSIONS.goal.progress_update,
  PERMISSIONS.goal.complete,
  PERMISSIONS.workflow.read,
  PERMISSIONS.timeline.create,
  PERMISSIONS.timeline.read,
  PERMISSIONS.timeline.update,
  PERMISSIONS.dashboard.read,
  PERMISSIONS.dashboard.metrics,
  PERMISSIONS.activity.read,
  PERMISSIONS.note.create,
  PERMISSIONS.note.read,
  PERMISSIONS.note.update,
  PERMISSIONS.note.delete,
  PERMISSIONS.docs.create,
  PERMISSIONS.docs.read,
  PERMISSIONS.docs.update,
  PERMISSIONS.docs.delete,
]

export const VIEWER_ROLE_PERMISSIONS: string[] = [
  PERMISSIONS.workspace.read,
  PERMISSIONS.organization.read,
  PERMISSIONS.team.read,
  PERMISSIONS.member.read,
  PERMISSIONS.role.read,
  PERMISSIONS.project.read,
  PERMISSIONS.task.read,
  PERMISSIONS.comment.read,
  PERMISSIONS.goal.read,
  PERMISSIONS.workflow.read,
  PERMISSIONS.timeline.read,
  PERMISSIONS.dashboard.read,
  PERMISSIONS.dashboard.metrics,
  PERMISSIONS.activity.read,
  PERMISSIONS.note.read,
  PERMISSIONS.docs.read,
]

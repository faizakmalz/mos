import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Users,
  CalendarDays,
  Shield,
  Building2,
  Target,
  Zap,
  Bot,
  NotebookPen,
  FileText,
  Wallet,
} from 'lucide-react'

export type OptionalModuleKey =
  | 'teams'
  | 'goals'
  | 'organization'
  | 'workflows'
  | 'ai'
  | 'notes'
  | 'docs'
  | 'finance'

export interface NavItem {
  href: string
  icon: LucideIcon
  label: string
  key: string
  /** If set, item is visible only when caller holds at least one of these permissions. */
  requiredPermissions?: string[]
}

/** Core navigation menus aligned with operational task visibility. */
export const CORE_NAV: NavItem[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Ringkasan', key: 'dashboard', requiredPermissions: ['dashboard.read'] },
  { href: '/tasks', icon: CheckSquare, label: 'Tugas', key: 'tasks', requiredPermissions: ['task.read'] },
  { href: '/projects', icon: FolderKanban, label: 'Proyek', key: 'projects', requiredPermissions: ['project.read'] },
  { href: '/finance', icon: Wallet, label: 'Keuangan & RAB', key: 'finance', requiredPermissions: ['project.update'] },
  { href: '/timeline', icon: CalendarDays, label: 'Jadwal', key: 'timeline', requiredPermissions: ['timeline.read'] },
  { href: '/docs', icon: FileText, label: 'Dokumen', key: 'docs', requiredPermissions: ['docs.read'] },
  { href: '/members', icon: Users, label: 'Tim', key: 'members', requiredPermissions: ['member.read'] },
]

export const OPTIONAL_NAV: NavItem[] = [
  { href: '/notes', icon: NotebookPen, label: 'Catatan', key: 'notes', requiredPermissions: ['note.read'] },
  { href: '/ai', icon: Bot, label: 'Asisten AI', key: 'ai', requiredPermissions: ['ai.read'] },
  { href: '/teams', icon: Building2, label: 'Divisi', key: 'teams', requiredPermissions: ['team.read'] },
  { href: '/goals', icon: Target, label: 'Target', key: 'goals', requiredPermissions: ['goal.read'] },
  { href: '/workflows', icon: Zap, label: 'Alur Kerja', key: 'workflows', requiredPermissions: ['workflow.create', 'workflow.update'] },
] satisfies NavItem[]

export const ADMIN_NAV: NavItem[] = [
  { href: '/roles', icon: Shield, label: 'Peran & Akses', key: 'roles', requiredPermissions: ['role.create', 'role.update', 'member.role_assign'] },
]

export const OPTIONAL_MODULE_KEYS = OPTIONAL_NAV.map((n) => n.key) as OptionalModuleKey[]

export interface PersonalNavItem {
  href: string
  icon: LucideIcon
  label: string
  module: OptionalModuleKey
}

export const PERSONAL_NAV: PersonalNavItem[] = [
  { href: '/docs/personal', icon: FileText, label: 'Dokumen Saya', module: 'docs' },
  { href: '/notes/personal', icon: NotebookPen, label: 'Catatan Saya', module: 'notes' },
]

/**
 * Picks the nav entry that best matches a pathname.
 * Longest matching href wins so /docs/personal highlights only itself.
 */
export function bestMatchHref(pathname: string, hrefs: string[]): string | null {
  let best: string | null = null
  for (const href of hrefs) {
    const matches = pathname === href || pathname.startsWith(`${href}/`)
    if (matches && (best === null || href.length > best.length)) {
      best = href
    }
  }
  return best
}

export const OPTIONAL_MODULE_LABELS: Record<OptionalModuleKey, string> = {
  teams: 'Divisi',
  goals: 'Target',
  organization: 'Organisasi',
  workflows: 'Alur Kerja',
  ai: 'Asisten AI',
  notes: 'Catatan',
  docs: 'Dokumen',
  finance: 'Keuangan & RAB',
}

/** enabledModules is a list of DISABLED module keys; [] means all enabled. */
export function isModuleEnabled(disabledKeys: string[] | undefined, key: OptionalModuleKey) {
  return !disabledKeys?.includes(key)
}

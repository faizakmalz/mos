import type { LucideIcon } from 'lucide-react'
import { LayoutDashboard, FolderKanban, Users, CalendarDays, Shield, Building2, Target, Zap, Bot, NotebookPen, FileText } from 'lucide-react'

export type OptionalModuleKey =
  | 'teams'
  | 'goals'
  | 'organization'
  | 'workflows'
  | 'ai'
  | 'notes'
  | 'docs'

export interface NavItem {
  href: string
  icon: LucideIcon
  label: string
  key: string
}

export const CORE_NAV: NavItem[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', key: 'dashboard' },
  { href: '/projects', icon: FolderKanban, label: 'Projects', key: 'projects' },
  { href: '/members', icon: Users, label: 'Members', key: 'members' },
  { href: '/people', icon: Users, label: 'People', key: 'people' },
  { href: '/timeline', icon: CalendarDays, label: 'Timeline', key: 'timeline' },
  { href: '/roles', icon: Shield, label: 'Roles', key: 'roles' },
]

export const OPTIONAL_NAV: NavItem[] = [
  { href: '/teams', icon: Building2, label: 'Teams', key: 'teams' },
  { href: '/goals', icon: Target, label: 'Goals', key: 'goals' },
  { href: '/organization', icon: Building2, label: 'Organization', key: 'organization' },
  { href: '/workflows', icon: Zap, label: 'Workflows', key: 'workflows' },
  { href: '/ai', icon: Bot, label: 'AI Assistant', key: 'ai' },
  { href: '/notes', icon: NotebookPen, label: 'Notes', key: 'notes' },
  { href: '/docs', icon: FileText, label: 'Docs', key: 'docs' },
] satisfies NavItem[]

export const OPTIONAL_MODULE_KEYS = OPTIONAL_NAV.map((n) => n.key) as OptionalModuleKey[]

/**
 * Personal scopes. These were unreachable: /notes/personal and /docs/personal
 * existed as routes but nothing linked to them, so archived and personal items
 * could only be reached by typing the URL.
 *
 * `module` ties each entry to the same enable/disable flag as its parent module.
 */
export interface PersonalNavItem {
  href: string
  icon: LucideIcon
  label: string
  module: OptionalModuleKey
}

export const PERSONAL_NAV: PersonalNavItem[] = [
  { href: '/notes/personal', icon: NotebookPen, label: 'My Notes', module: 'notes' },
  { href: '/docs/personal', icon: FileText, label: 'My Docs', module: 'docs' },
]

/**
 * Picks the nav entry that best matches a pathname.
 *
 * A plain `startsWith` marks both /notes and /notes/personal active at once, so
 * the longest matching href wins and the sub-route wins over its parent.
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
  teams: 'Teams',
  goals: 'Goals',
  organization: 'Organization',
  workflows: 'Workflows',
  ai: 'AI Assistant',
  notes: 'Notes',
  docs: 'Docs',
}

/** enabledModules is a list of DISABLED module keys; [] means all enabled. */
export function isModuleEnabled(disabledKeys: string[] | undefined, key: OptionalModuleKey) {
  return !disabledKeys?.includes(key)
}
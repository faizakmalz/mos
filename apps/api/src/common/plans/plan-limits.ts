export type WorkspacePlanTier = 'free' | 'starter' | 'studio' | 'business'

export interface PlanLimits {
  plan: WorkspacePlanTier
  label: string
  maxMembers: number
  maxActiveProjects: number | null // null = unlimited
  storageLimitGb: number
  monthlyPriceIdr: number
}

const PLAN_TABLE: Record<WorkspacePlanTier, PlanLimits> = {
  free: {
    plan: 'free',
    label: 'Closed Beta / Starter',
    maxMembers: 8,
    maxActiveProjects: 10,
    storageLimitGb: 5,
    monthlyPriceIdr: 0,
  },
  starter: {
    plan: 'starter',
    label: 'Starter',
    maxMembers: 8,
    maxActiveProjects: 10,
    storageLimitGb: 5,
    monthlyPriceIdr: 199_000,
  },
  studio: {
    plan: 'studio',
    label: 'Studio / Growth',
    maxMembers: 20,
    maxActiveProjects: null,
    storageLimitGb: 25,
    monthlyPriceIdr: 399_000,
  },
  business: {
    plan: 'business',
    label: 'Business / KJA',
    maxMembers: 50,
    maxActiveProjects: null,
    storageLimitGb: 100,
    monthlyPriceIdr: 799_000,
  },
}

export function getPlanLimits(plan?: string | null): PlanLimits {
  const key = (plan ?? 'free').toLowerCase() as WorkspacePlanTier
  return PLAN_TABLE[key] ?? PLAN_TABLE.free
}

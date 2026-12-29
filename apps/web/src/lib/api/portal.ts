import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export type PortalDeliverableStatus =
  | 'draft'
  | 'review'
  | 'revision_requested'
  | 'approved'
  | 'done'

export interface PortalComment {
  id: string
  version: number
  authorType: 'client' | 'team'
  authorName: string
  body: string
  createdAt: string
}

export interface PortalDeliverable {
  id: string
  title: string
  description: string | null
  fileUrl: string | null
  version: number
  status: PortalDeliverableStatus
  clientNote: string | null
  actedAt: string | null
  actedByLabel: string | null
  comments: PortalComment[]
}

export interface ProjectPortalOverview {
  project: {
    id: string
    name: string
    clientName: string | null
    clientContact: string | null
    status: string
  }
  link: {
    id: string
    token: string
    hasPin: boolean
    revisionLimit: number
    revisionCount: number
    expiresAt: string | null
    createdAt: string
  } | null
  deliverables: PortalDeliverable[]
}

export interface PublicPortalView {
  projectName: string
  clientName: string | null
  projectStatus?: string
  requiresPin: boolean
  unlocked: boolean
  revisionLimit: number
  revisionCount: number
  expiresAt: string | null
  deliverables: PortalDeliverable[]
}

export const portalApi = {
  getProjectPortal: (projectId: string) =>
    apiClient.get<ApiSuccessResponse<ProjectPortalOverview>>(`/projects/${projectId}/portal`),

  createOrRotateLink: (
    projectId: string,
    data: { pin?: string; revisionLimit?: number; expiresInDays?: number },
  ) => apiClient.post<ApiSuccessResponse<ProjectPortalOverview['link']>>(`/projects/${projectId}/portal/link`, data),

  revokeLink: (projectId: string) =>
    apiClient.delete(`/projects/${projectId}/portal/link`),

  createDeliverable: (
    projectId: string,
    data: { title: string; description?: string; fileUrl?: string },
  ) => apiClient.post<ApiSuccessResponse<PortalDeliverable>>(`/projects/${projectId}/portal/deliverables`, data),

  updateDeliverable: (
    projectId: string,
    deliverableId: string,
    data: { version?: number; status?: PortalDeliverableStatus; fileUrl?: string; teamComment?: string },
  ) =>
    apiClient.patch<ApiSuccessResponse<PortalDeliverable>>(
      `/projects/${projectId}/portal/deliverables/${deliverableId}`,
      data,
    ),

  getPublicPortal: (token: string) =>
    apiClient.get<ApiSuccessResponse<PublicPortalView>>(`/portal/${token}`),

  verifyPin: (token: string, pin: string) =>
    apiClient.post<ApiSuccessResponse<{ portalSession: string; portal: PublicPortalView }>>(
      `/portal/${token}/verify-pin`,
      { pin },
    ),

  respond: (
    token: string,
    deliverableId: string,
    data: { action: 'approve' | 'request_revision'; note?: string; clientName?: string },
  ) =>
    apiClient.post<ApiSuccessResponse<{ deliverable: PortalDeliverable; revisionCount: number; revisionLimit: number }>>(
      `/portal/${token}/deliverables/${deliverableId}/respond`,
      data,
    ),
}

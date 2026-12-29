import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export type DocType = 'docx' | 'xlsx'

export interface DocLinkSummary {
  id: string
  title: string
  type: DocType
  projectId: string | null
}

export interface Doc {
  id: string
  workspaceId: string
  projectId: string | null
  profileId: string | null
  createdBy: string | null
  updatedBy: string | null
  title: string
  type: DocType
  fileKey: string | null
  fileName: string | null
  fileSize: number | null
  mimeType: string | null
  version: number
  content: Record<string, unknown>[] | null
  isPinned: boolean
  isArchived: boolean
  position: number
  createdAt: string
  updatedAt: string
}

export interface CreateDocInput {
  title: string
  type: DocType
  projectId?: string
  isPinned?: boolean
  position?: number
  content?: Record<string, unknown>[] | null
}

export interface UpdateDocInput {
  title?: string
  content?: Record<string, unknown>[] | null
  isPinned?: boolean
  isArchived?: boolean
  position?: number
}

export interface DocListParams {
  scope?: 'workspace' | 'project' | 'personal'
  projectId?: string
  archived?: boolean
  pinned?: boolean
  type?: DocType
}

function buildForm(data: CreateDocInput, file: File): FormData {
  const form = new FormData()
  form.append('title', data.title)
  form.append('type', data.type)
  if (data.projectId) form.append('projectId', data.projectId)
  form.append('file', file)
  return form
}

export const docsApi = {
  list: (params?: DocListParams) =>
    apiClient.get<ApiSuccessResponse<Doc[]>>('/docs', { params }),

  get: (id: string) => apiClient.get<ApiSuccessResponse<Doc>>(`/docs/${id}`),

  create: (data: CreateDocInput) =>
    apiClient.post<ApiSuccessResponse<Doc>>('/docs', data),

  createPersonal: (data: CreateDocInput) =>
    apiClient.post<ApiSuccessResponse<Doc>>('/docs/personal', data),

  upload: (data: CreateDocInput, file: File) =>
    apiClient.post<ApiSuccessResponse<Doc>>('/docs/upload', buildForm(data, file), {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  uploadPersonal: (data: CreateDocInput, file: File) =>
    apiClient.post<ApiSuccessResponse<Doc>>('/docs/upload/personal', buildForm(data, file), {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  download: (id: string) =>
    apiClient.get<Blob>(`/docs/${id}/download`, { responseType: 'blob' }),

  saveFile: (id: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return apiClient.post<ApiSuccessResponse<Doc>>(`/docs/${id}/file`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  update: (id: string, data: UpdateDocInput) =>
    apiClient.patch<ApiSuccessResponse<Doc>>(`/docs/${id}`, data),

  togglePin: (id: string, pinned: boolean) =>
    apiClient.patch<ApiSuccessResponse<Doc>>(`/docs/${id}/pin`, { pinned }),

  toggleArchive: (id: string, archived: boolean) =>
    apiClient.patch<ApiSuccessResponse<Doc>>(`/docs/${id}/archive`, { archived }),

  remove: (id: string) => apiClient.delete(`/docs/${id}`),
}
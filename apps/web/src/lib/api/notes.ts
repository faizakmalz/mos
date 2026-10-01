import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface NoteBlock {
  type: string
  attrs?: Record<string, unknown>
  content?: NoteBlock[]
  text?: string
  checked?: boolean
}

export interface Note {
  id: string
  workspaceId: string
  projectId: string | null
  profileId: string | null
  createdBy: string | null
  updatedBy: string | null
  title: string
  content: NoteBlock[] | null
  icon: string | null
  color: string | null
  isPinned: boolean
  isArchived: boolean
  position: number
  createdAt: string
  updatedAt: string
}

export interface CreateNoteInput {
  title: string
  projectId?: string
  content?: NoteBlock[] | null
  icon?: string
  color?: string
  isPinned?: boolean
  position?: number
}

export interface UpdateNoteInput {
  title?: string
  content?: NoteBlock[] | null
  icon?: string | null
  color?: string | null
  isPinned?: boolean
  isArchived?: boolean
  position?: number
}

export interface NoteListParams {
  scope?: 'workspace' | 'project' | 'personal'
  projectId?: string
  archived?: boolean
  pinned?: boolean
}

export const notesApi = {
  list: (params?: NoteListParams) =>
    apiClient.get<ApiSuccessResponse<Note[]>>('/notes', { params }),

  get: (id: string) => apiClient.get<ApiSuccessResponse<Note>>(`/notes/${id}`),

  create: (data: CreateNoteInput) =>
    apiClient.post<ApiSuccessResponse<Note>>('/notes', data),

  createPersonal: (data: CreateNoteInput) =>
    apiClient.post<ApiSuccessResponse<Note>>('/notes/personal', data),

  update: (id: string, data: UpdateNoteInput) =>
    apiClient.patch<ApiSuccessResponse<Note>>(`/notes/${id}`, data),

  togglePin: (id: string, pinned: boolean) =>
    apiClient.patch<ApiSuccessResponse<Note>>(`/notes/${id}/pin`, { pinned }),

  toggleArchive: (id: string, archived: boolean) =>
    apiClient.patch<ApiSuccessResponse<Note>>(`/notes/${id}/archive`, { archived }),

  remove: (id: string) => apiClient.delete(`/notes/${id}`),
}
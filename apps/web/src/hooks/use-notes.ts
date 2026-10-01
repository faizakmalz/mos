'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notesApi, type Note, type NoteListParams } from '@/lib/api/notes'

export const noteKeys = {
  all: ['notes'] as const,
  list: (params?: NoteListParams) => ['notes', 'list', params] as const,
  detail: (id: string) => ['notes', id] as const,
}

export function useNotes(params?: NoteListParams) {
  return useQuery({
    queryKey: noteKeys.list(params),
    queryFn: () => notesApi.list(params).then((r) => r.data.data),
  })
}

export function useNote(id: string) {
  return useQuery({
    queryKey: noteKeys.detail(id),
    queryFn: () => notesApi.get(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useCreateNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof notesApi.create>[0]) => notesApi.create(data).then((r) => r.data.data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: noteKeys.all })
    },
  })
}

export function useCreatePersonalNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof notesApi.createPersonal>[0]) => notesApi.createPersonal(data).then((r) => r.data.data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: noteKeys.all })
    },
  })
}

export function useUpdateNote(id: string, params?: NoteListParams) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof notesApi.update>[1]) => notesApi.update(id, data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: noteKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: noteKeys.all })
    },
  })
}

export function useTogglePin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) => notesApi.togglePin(id, pinned),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: noteKeys.all }),
  })
}

export function useToggleArchive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      notesApi.toggleArchive(id, archived),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: noteKeys.all }),
  })
}

export function useDeleteNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => notesApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: noteKeys.all }),
  })
}
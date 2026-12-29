'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { docsApi, type DocListParams } from '@/lib/api/docs'

export const docKeys = {
  all: ['docs'] as const,
  list: (params?: DocListParams) => ['docs', 'list', params] as const,
  detail: (id: string) => ['docs', id] as const,
}

export function useDocs(params?: DocListParams) {
  return useQuery({
    queryKey: docKeys.list(params),
    queryFn: () => docsApi.list(params).then((r) => r.data.data),
  })
}

export function useDoc(id: string) {
  return useQuery({
    queryKey: docKeys.detail(id),
    queryFn: () => docsApi.get(id).then((r) => r.data.data),
    enabled: !!id,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  })
}

export function useCreateDoc() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof docsApi.create>[0]) => docsApi.create(data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docKeys.all })
    },
  })
}

export function useCreatePersonalDoc() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof docsApi.createPersonal>[0]) => docsApi.createPersonal(data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docKeys.all })
    },
  })
}

export function useUploadDoc() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ data, file }: { data: Parameters<typeof docsApi.upload>[0]; file: File }) =>
      docsApi.upload(data, file).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docKeys.all })
    },
  })
}

export function useUploadPersonalDoc() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ data, file }: { data: Parameters<typeof docsApi.uploadPersonal>[0]; file: File }) =>
      docsApi.uploadPersonal(data, file).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docKeys.all })
    },
  })
}

export function useUpdateDoc(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof docsApi.update>[1]) => docsApi.update(id, data).then((r) => r.data.data),
    onSuccess: (updated) => {
      queryClient.setQueryData(docKeys.detail(id), updated)
      queryClient.invalidateQueries({ queryKey: ['docs', 'list'] })
    },
  })
}

export function useSaveDocFile(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => docsApi.saveFile(id, file).then((r) => r.data.data),
    onSuccess: (updated) => {
      queryClient.setQueryData(docKeys.detail(id), updated)
      queryClient.invalidateQueries({ queryKey: ['docs', 'list'] })
    },
  })
}

export function useToggleDocPin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) => docsApi.togglePin(id, pinned),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: docKeys.all }),
  })
}

export function useToggleDocArchive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      docsApi.toggleArchive(id, archived),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: docKeys.all }),
  })
}

export function useDeleteDoc() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => docsApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: docKeys.all }),
  })
}
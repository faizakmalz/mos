'use client'

import { useParams } from 'next/navigation'
import { DocWorkspaceShell } from '@/components/docs/doc-workspace-shell'

export default function FullscreenDocPage() {
  const { id } = useParams<{ id: string }>()
  return <DocWorkspaceShell id={id} />
}

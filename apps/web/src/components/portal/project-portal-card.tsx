'use client'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Link2,
  Copy,
  Check,
  ExternalLink,
  Plus,
  Shield,
  Trash2,
  MessageCircle,
  RefreshCw,
} from 'lucide-react'
import { portalApi, type PortalDeliverableStatus } from '@/lib/api/portal'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { getApiErrorMessage } from '@/lib/api/error'
import { formatDate } from '@/lib/utils'

const STATUS_LABEL: Record<PortalDeliverableStatus, { label: string; variant: 'secondary' | 'info' | 'warning' | 'success' | 'default' }> = {
  draft: { label: 'Draft', variant: 'secondary' },
  review: { label: 'Menunggu Review', variant: 'info' },
  revision_requested: { label: 'Revisi Diminta', variant: 'warning' },
  approved: { label: 'Disetujui', variant: 'success' },
  done: { label: 'Selesai', variant: 'default' },
}

export function ProjectPortalCard({ projectId }: { projectId: string }) {
  const qc = useQueryClient()
  const portalKey = ['project-portal', projectId] as const

  const { data, isLoading } = useQuery({
    queryKey: portalKey,
    queryFn: () => portalApi.getProjectPortal(projectId).then((r) => r.data.data),
  })

  const [pin, setPin] = useState('')
  const [revisionLimit, setRevisionLimit] = useState(3)
  const [copied, setCopied] = useState(false)
  const [waCopied, setWaCopied] = useState(false)

  const [delTitle, setDelTitle] = useState('')
  const [delUrl, setDelUrl] = useState('')
  const [delDesc, setDelDesc] = useState('')

  const createLink = useMutation({
    mutationFn: () =>
      portalApi.createOrRotateLink(projectId, {
        pin: pin.trim() || undefined,
        revisionLimit,
      }),
    onSuccess: () => {
      setPin('')
      void qc.invalidateQueries({ queryKey: portalKey })
    },
  })

  const revokeLink = useMutation({
    mutationFn: () => portalApi.revokeLink(projectId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: portalKey }),
  })

  const addDeliverable = useMutation({
    mutationFn: () =>
      portalApi.createDeliverable(projectId, {
        title: delTitle.trim(),
        fileUrl: delUrl.trim() || undefined,
        description: delDesc.trim() || undefined,
      }),
    onSuccess: () => {
      setDelTitle('')
      setDelUrl('')
      setDelDesc('')
      void qc.invalidateQueries({ queryKey: portalKey })
    },
  })

  const bumpVersion = useMutation({
    mutationFn: (vars: { id: string; nextVersion: number }) =>
      portalApi.updateDeliverable(projectId, vars.id, {
        version: vars.nextVersion,
        status: 'review',
        teamComment: `Mengunggah versi v${vars.nextVersion} untuk review`,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: portalKey }),
  })

  const portalUrl =
    typeof window !== 'undefined' && data?.link?.token
      ? `${window.location.origin}/portal/${data.link.token}`
      : data?.link?.token
        ? `/portal/${data.link.token}`
        : ''

  const waMessage = data?.link
    ? `Halo ${data.project.clientName ?? 'Klien'}, progres terbaru proyek "${data.project.name}" sudah siap ditinjau dan disetujui di tautan berikut: ${portalUrl}`
    : ''

  const waHref = waMessage
    ? `https://wa.me/${(data?.project.clientContact ?? '').replace(/[^\d]/g, '')}?text=${encodeURIComponent(waMessage)}`
    : '#'

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              Client Portal &amp; Approval Tracker
            </CardTitle>
            <CardDescription>
              Bagikan tautan review tanpa login klien, lacak kuota revisi, dan catat persetujuan berversi.
            </CardDescription>
          </div>
          {data?.project.clientName && (
            <Badge variant="secondary">Klien: {data.project.clientName}</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="sm" />
          </div>
        ) : !data?.link ? (
          <div className="rounded-lg border bg-muted/40 p-4 space-y-3">
            <p className="text-sm font-medium">Aktifkan Magic Link Portal Klien</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="portal-pin-input" className="text-xs text-muted-foreground">
                  PIN 4 Digit (opsional)
                </label>
                <Input
                  id="portal-pin-input"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Contoh: 4829"
                  maxLength={4}
                />
              </div>
              <div>
                <label htmlFor="portal-rev-limit" className="text-xs text-muted-foreground">
                  Batas Kuota Revisi
                </label>
                <Input
                  id="portal-rev-limit"
                  type="number"
                  min={1}
                  max={50}
                  value={revisionLimit}
                  onChange={(e) => setRevisionLimit(Number(e.target.value) || 3)}
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => createLink.mutate()}
                  isLoading={createLink.isPending}
                >
                  Buat Link Portal
                </Button>
              </div>
            </div>
            {createLink.error && (
              <p className="text-xs text-destructive">{getApiErrorMessage(createLink.error)}</p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="info" className="tabular-nums">
                    Revisi: {data.link.revisionCount} / {data.link.revisionLimit}
                  </Badge>
                  {data.link.hasPin && (
                    <Badge variant="secondary" className="gap-1">
                      <Shield className="h-3 w-3" /> Dilindungi PIN
                    </Badge>
                  )}
                  {data.link.expiresAt && (
                    <span className="text-muted-foreground tabular-nums">
                      Berlaku s.d. {formatDate(data.link.expiresAt)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => createLink.mutate()}
                    isLoading={createLink.isPending}
                    title="Putar token baru"
                  >
                    <RefreshCw className="h-3.5 w-3.5 mr-1" /> Rotasi Link
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => revokeLink.mutate()}
                    isLoading={revokeLink.isPending}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Cabut
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Input value={portalUrl} readOnly className="flex-1 min-w-[200px] text-xs font-mono" />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(portalUrl)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1800)
                  }}
                >
                  {copied ? <Check className="h-3.5 w-3.5 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                  {copied ? 'Tersalin' : 'Salin Link'}
                </Button>
                <a href={portalUrl} target="_blank" rel="noreferrer">
                  <Button type="button" size="sm" variant="outline">
                    <ExternalLink className="h-3.5 w-3.5 mr-1" /> Buka
                  </Button>
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(waMessage)
                    setWaCopied(true)
                    setTimeout(() => setWaCopied(false), 1800)
                  }}
                >
                  <MessageCircle className="h-3.5 w-3.5 mr-1" />
                  {waCopied ? 'Pesan WA Tersalin' : 'Salin Pesan WA'}
                </Button>
                {data.project.clientContact && (
                  <a href={waHref} target="_blank" rel="noreferrer">
                    <Button type="button" size="sm">
                      Kirim ke WA
                    </Button>
                  </a>
                )}
              </div>
            </div>

            {/* Add deliverable */}
            <div className="rounded-lg border p-3.5 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Tambah Deliverable untuk Review Klien
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input
                  placeholder="Judul (mis. Desain Landing Page)"
                  value={delTitle}
                  onChange={(e) => setDelTitle(e.target.value)}
                />
                <Input
                  placeholder="Tautan preview / file (https://...)"
                  value={delUrl}
                  onChange={(e) => setDelUrl(e.target.value)}
                />
                <div className="flex gap-2">
                  <Input
                    placeholder="Catatan singkat"
                    value={delDesc}
                    onChange={(e) => setDelDesc(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!delTitle.trim()}
                    onClick={() => addDeliverable.mutate()}
                    isLoading={addDeliverable.isPending}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {addDeliverable.error && (
                <p className="text-xs text-destructive">{getApiErrorMessage(addDeliverable.error)}</p>
              )}
            </div>

            {/* Deliverables list */}
            {data.deliverables.length > 0 && (
              <div className="divide-y rounded-lg border">
                {data.deliverables.map((d) => {
                  const st = STATUS_LABEL[d.status] ?? STATUS_LABEL.review
                  return (
                    <div key={d.id} className="p-3.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-sm truncate">{d.title}</span>
                          <Badge variant="outline" className="tabular-nums">v{d.version}</Badge>
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          {d.status === 'revision_requested' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => bumpVersion.mutate({ id: d.id, nextVersion: d.version + 1 })}
                              isLoading={bumpVersion.isPending}
                            >
                              Kirim v{d.version + 1}
                            </Button>
                          )}
                        </div>
                      </div>
                      {d.clientNote && (
                        <p className="text-xs text-muted-foreground">
                          Catatan klien ({d.actedByLabel ?? 'Klien'}): &ldquo;{d.clientNote}&rdquo;
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

'use client'
import { useState } from 'react'
import { useParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink, Lock, RotateCcw, ShieldCheck } from 'lucide-react'
import { portalApi, type PortalDeliverableStatus } from '@/lib/api/portal'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { getApiErrorMessage } from '@/lib/api/error'
import { formatDate } from '@/lib/utils'

const STATUS_BADGE: Record<
  PortalDeliverableStatus,
  { label: string; variant: 'secondary' | 'info' | 'warning' | 'success' | 'default' }
> = {
  draft: { label: 'Draft', variant: 'secondary' },
  review: { label: 'Menunggu Review', variant: 'info' },
  revision_requested: { label: 'Revisi Diminta', variant: 'warning' },
  approved: { label: 'Disetujui', variant: 'success' },
  done: { label: 'Selesai', variant: 'default' },
}

export default function PublicClientPortalPage() {
  const { token } = useParams<{ token: string }>()
  const qc = useQueryClient()
  const queryKey = ['public-portal', token] as const

  const [pinInput, setPinInput] = useState('')
  const [clientName, setClientName] = useState('')
  const [notesById, setNotesById] = useState<Record<string, string>>({})

  const { data: portal, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => portalApi.getPublicPortal(token).then((r) => r.data.data),
    retry: false,
  })

  const verifyPin = useMutation({
    mutationFn: () => portalApi.verifyPin(token, pinInput.trim()),
    onSuccess: (res) => {
      qc.setQueryData(queryKey, res.data.data.portal)
      setPinInput('')
    },
  })

  const respond = useMutation({
    mutationFn: (vars: { deliverableId: string; action: 'approve' | 'request_revision' }) =>
      portalApi.respond(token, vars.deliverableId, {
        action: vars.action,
        note: notesById[vars.deliverableId]?.trim() || undefined,
        clientName: clientName.trim() || undefined,
      }),
    onSuccess: (_res, vars) => {
      setNotesById((prev) => ({ ...prev, [vars.deliverableId]: '' }))
      void qc.invalidateQueries({ queryKey })
    },
  })

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !portal) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md shadow-xs">
          <CardHeader>
            <CardTitle>Tautan Portal Tidak Tersedia</CardTitle>
            <CardDescription>
              {isError ? getApiErrorMessage(error) : 'Tautan ini sudah dicabut atau kedaluwarsa.'}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (portal.requiresPin && !portal.unlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm shadow-xs">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Lock className="h-5 w-5" />
            </div>
            <CardTitle>{portal.projectName}</CardTitle>
            <CardDescription>
              Masukkan PIN 4 digit untuk melihat progres &amp; persetujuan proyek.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="PIN 4 digit"
              maxLength={4}
              className="text-center text-lg tracking-widest tabular-nums"
            />
            {verifyPin.error && (
              <p className="text-xs text-destructive text-center">{getApiErrorMessage(verifyPin.error)}</p>
            )}
            <Button
              className="w-full"
              disabled={pinInput.length !== 4}
              onClick={() => verifyPin.mutate()}
              isLoading={verifyPin.isPending}
            >
              Buka Portal
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const quotaReached = portal.revisionCount >= portal.revisionLimit

  return (
    <div className="min-h-screen bg-background py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <Card className="shadow-xs">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Client Approval Portal
                </p>
                <CardTitle className="mt-1 text-2xl">{portal.projectName}</CardTitle>
                {portal.clientName && (
                  <CardDescription className="mt-1">Klien: {portal.clientName}</CardDescription>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={quotaReached ? 'warning' : 'info'} className="tabular-nums">
                  Kuota Revisi: {portal.revisionCount} / {portal.revisionLimit}
                </Badge>
                {portal.requiresPin && (
                  <Badge variant="success" className="gap-1">
                    <ShieldCheck className="h-3 w-3" /> Terverifikasi
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="max-w-xs">
              <label htmlFor="portal-client-name" className="text-xs text-muted-foreground">
                Nama Anda (untuk bukti persetujuan)
              </label>
              <Input
                id="portal-client-name"
                className="mt-1"
                placeholder={portal.clientName ?? 'Nama PIC Klien'}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {portal.deliverables.length === 0 ? (
          <Card className="shadow-xs">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Belum ada deliverable yang dibagikan untuk review saat ini.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {portal.deliverables.map((d) => {
              const st = STATUS_BADGE[d.status] ?? STATUS_BADGE.review
              return (
                <Card key={d.id} className="shadow-xs">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">{d.title}</CardTitle>
                        <Badge variant="outline" className="tabular-nums">v{d.version}</Badge>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </div>
                      {d.fileUrl && (
                        <a
                          href={d.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          Buka Preview <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                    {d.description && <CardDescription>{d.description}</CardDescription>}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {d.actedAt && (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Respon terakhir oleh <strong>{d.actedByLabel ?? 'Klien'}</strong> pada{' '}
                        {formatDate(d.actedAt)}
                      </p>
                    )}

                    {d.comments.length > 0 && (
                      <div className="space-y-2 rounded-lg bg-muted/50 p-3">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Riwayat Catatan
                        </p>
                        {d.comments.map((c) => (
                          <div key={c.id} className="text-xs space-y-0.5">
                            <span className="font-semibold">{c.authorName}</span>{' '}
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 tabular-nums">
                              v{c.version}
                            </Badge>{' '}
                            <span className="text-muted-foreground tabular-nums">
                              · {formatDate(c.createdAt)}
                            </span>
                            <p className="text-foreground">{c.body}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2.5 pt-1">
                      <Textarea
                        rows={2}
                        placeholder="Catatan review atau poin revisi (opsional)..."
                        value={notesById[d.id] ?? ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [d.id]: e.target.value }))
                        }
                      />
                      {respond.error && (
                        <p className="text-xs text-destructive">{getApiErrorMessage(respond.error)}</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={quotaReached || respond.isPending}
                          onClick={() =>
                            respond.mutate({ deliverableId: d.id, action: 'request_revision' })
                          }
                        >
                          <RotateCcw className="h-4 w-4 mr-1.5" />
                          {quotaReached ? 'Kuota Revisi Habis' : 'Minta Revisi'}
                        </Button>
                        <Button
                          type="button"
                          disabled={respond.isPending}
                          onClick={() => respond.mutate({ deliverableId: d.id, action: 'approve' })}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1.5" />
                          Setujui (Approve)
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

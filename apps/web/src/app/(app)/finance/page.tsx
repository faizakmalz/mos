'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import {
  Wallet,
  TrendingUp,
  Receipt,
  AlertCircle,
  FileSpreadsheet,
  Search,
  Check,
  X,
  Pencil,
  ArrowUpRight,
} from 'lucide-react'
import { useProjects } from '@/hooks/use-projects'
import { useDocs } from '@/hooks/use-docs'
import { useIsWorkspaceAdmin } from '@/hooks/use-workspace-admin'
import { projectsApi, type Project } from '@/lib/api/projects'
import { formatIdr } from '@/lib/project-templates'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { cn, formatDate } from '@/lib/utils'

type FinanceFilter = 'all' | 'ready_to_bill' | 'has_budget'

function toNum(v?: string | null): number {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

export default function FinanceOverviewPage() {
  const queryClient = useQueryClient()
  const { isAdmin } = useIsWorkspaceAdmin()
  const { data: projects, isLoading: projectsLoading } = useProjects()
  const { data: projectXlsx } = useDocs({ scope: 'project', type: 'xlsx', archived: false })
  const { data: wsXlsx } = useDocs({ scope: 'workspace', type: 'xlsx', archived: false })

  const [filter, setFilter] = useState<FinanceFilter>('all')
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftBudget, setDraftBudget] = useState('')
  const [draftBilled, setDraftBilled] = useState('')
  const [saving, setSaving] = useState(false)

  const activeProjects = useMemo(
    () => (projects ?? []).filter((p) => p.status !== 'cancelled' && p.status !== 'archived'),
    [projects],
  )

  const totals = useMemo(() => {
    let totalBudget = 0
    let totalBilled = 0
    let readyCount = 0
    for (const p of activeProjects) {
      const b = toNum(p.budgetAmount)
      const bl = toNum(p.billedAmount)
      totalBudget += b
      totalBilled += bl
      if (b > 0) {
        const billedPct = Math.round((bl / b) * 100)
        if ((Number(p.progress) || 0) >= billedPct + 10 && bl < b) {
          readyCount++
        }
      }
    }
    const remaining = Math.max(0, totalBudget - totalBilled)
    const pct = totalBudget > 0 ? Math.min(100, Math.round((totalBilled / totalBudget) * 100)) : 0
    return { totalBudget, totalBilled, remaining, pct, readyCount }
  }, [activeProjects])

  const xlsxByProject = useMemo(() => {
    const map = new Map<string, Array<{ id: string; title: string; version: number }>>()
    for (const d of projectXlsx ?? []) {
      if (!d.projectId) continue
      const list = map.get(d.projectId) ?? []
      list.push({ id: d.id, title: d.title, version: d.version })
      map.set(d.projectId, list)
    }
    return map
  }, [projectXlsx])

  const allSpreadsheets = useMemo(
    () => [...(projectXlsx ?? []), ...(wsXlsx ?? [])],
    [projectXlsx, wsXlsx],
  )

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeProjects.filter((p) => {
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          (p.clientName ?? '').toLowerCase().includes(q) ||
          (p.code ?? '').toLowerCase().includes(q)
        if (!hit) return false
      }
      const b = toNum(p.budgetAmount)
      const bl = toNum(p.billedAmount)
      if (filter === 'has_budget') return b > 0 || bl > 0
      if (filter === 'ready_to_bill') {
        if (b <= 0 || bl >= b) return false
        const billedPct = Math.round((bl / b) * 100)
        return (Number(p.progress) || 0) >= billedPct + 10
      }
      return true
    })
  }, [activeProjects, filter, search])

  const startEdit = (p: Project) => {
    setEditingId(p.id)
    setDraftBudget(p.budgetAmount ? String(toNum(p.budgetAmount)) : '')
    setDraftBilled(p.billedAmount ? String(toNum(p.billedAmount)) : '')
  }

  const saveEdit = async (projectId: string) => {
    setSaving(true)
    try {
      await projectsApi.update(projectId, {
        budgetAmount: draftBudget.trim() ? Number(draftBudget) : undefined,
        billedAmount: draftBilled.trim() ? Number(draftBilled) : undefined,
      })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['goals'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setEditingId(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Keuangan, RAB &amp; Termin Lintas Proyek
          </h1>
          <p className="text-sm text-muted-foreground">
            Rekap nilai kontrak RAB, termin yang sudah ditagihkan, kesiapan termin berdasarkan progres kerja, dan file spreadsheet keuangan.
          </p>
        </div>
        <Link href="/projects">
          <Button variant="outline" size="sm">
            Daftar Semua Proyek
          </Button>
        </Link>
      </div>

      {/* 4 KPI Keuangan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-xs">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total Nilai Kontrak / RAB</p>
                <p className="mt-1.5 text-xl font-bold tabular-nums">{formatIdr(totals.totalBudget)}</p>
              </div>
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Sudah Ditagih (Termin)</p>
                <p className="mt-1.5 text-xl font-bold text-emerald-600 tabular-nums">
                  {formatIdr(totals.totalBilled)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {totals.pct}% dari total RAB
                </p>
              </div>
              <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Sisa Belum Ditagih</p>
                <p className="mt-1.5 text-xl font-bold tabular-nums">{formatIdr(totals.remaining)}</p>
              </div>
              <div className="rounded-lg bg-muted p-2 text-muted-foreground">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Siap Tagih Termin</p>
                <p className="mt-1.5 text-xl font-bold text-amber-600 tabular-nums">
                  {totals.readyCount} proyek
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Progres kerja melebihi % termin
                </p>
              </div>
              <div className="rounded-lg bg-amber-100 p-2 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                <AlertCircle className="h-4 w-4" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: 'all', label: `Semua Proyek (${activeProjects.length})` },
              { id: 'ready_to_bill', label: `Siap Tagih Termin (${totals.readyCount})` },
              { id: 'has_budget', label: 'Ada RAB Terisi' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'rounded-md px-3 py-1.5 font-medium transition-colors',
                filter === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari proyek atau klien..."
            className="h-9 w-56 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Tabel Rekap RAB & Termin Proyek */}
      <Card className="shadow-xs">
        <CardContent className="p-0">
          {projectsLoading ? (
            <div className="flex justify-center py-12">
              <Spinner size="lg" />
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Tidak ada proyek sesuai filter keuangan saat ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Proyek &amp; Klien</th>
                    <th className="px-3 py-3 text-left">Progres Kerja</th>
                    <th className="px-3 py-3 text-left">Nilai RAB</th>
                    <th className="px-3 py-3 text-left">Termin Tertagih</th>
                    <th className="px-3 py-3 text-left">Sisa Tagihan</th>
                    <th className="px-3 py-3 text-left">File RAB</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredProjects.map((p) => {
                    const budget = toNum(p.budgetAmount)
                    const billed = toNum(p.billedAmount)
                    const rem = Math.max(0, budget - billed)
                    const billedPct = budget > 0 ? Math.min(100, Math.round((billed / budget) * 100)) : 0
                    const workPct = Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0)))
                    const readyToBill = budget > 0 && billed < budget && workPct >= billedPct + 10
                    const files = xlsxByProject.get(p.id) ?? []
                    const isEditing = editingId === p.id

                    return (
                      <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <Link
                            href={`/projects/${p.id}`}
                            className="font-medium hover:text-primary hover:underline block"
                          >
                            {p.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {p.clientName ? `Klien: ${p.clientName}` : 'Internal'}
                            {p.dueDate ? ` • Tenggat ${formatDate(p.dueDate)}` : ''}
                          </p>
                        </td>

                        <td className="px-3 py-3 text-xs tabular-nums">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold w-9">{workPct}%</span>
                            <div className="h-1.5 w-20 rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${workPct}%` }}
                              />
                            </div>
                          </div>
                          {readyToBill && (
                            <Badge variant="warning" className="mt-1 text-[10px]">
                              Siap Termin ({workPct}% vs {billedPct}%)
                            </Badge>
                          )}
                        </td>

                        <td className="px-3 py-3 text-xs tabular-nums">
                          {isEditing ? (
                            <Input
                              type="number"
                              value={draftBudget}
                              onChange={(e) => setDraftBudget(e.target.value)}
                              className="h-8 w-36 text-xs"
                              placeholder="Nilai RAB (Rp)"
                            />
                          ) : budget > 0 ? (
                            <span className="font-medium">{formatIdr(budget)}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>

                        <td className="px-3 py-3 text-xs tabular-nums">
                          {isEditing ? (
                            <Input
                              type="number"
                              value={draftBilled}
                              onChange={(e) => setDraftBilled(e.target.value)}
                              className="h-8 w-36 text-xs"
                              placeholder="Termin tertagih"
                            />
                          ) : (
                            <div>
                              <span className="font-semibold text-emerald-600">{formatIdr(billed)}</span>
                              {budget > 0 && (
                                <span className="ml-1.5 text-muted-foreground">({billedPct}%)</span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3 text-xs tabular-nums font-medium">
                          {budget > 0 ? formatIdr(rem) : <span className="text-muted-foreground">—</span>}
                        </td>

                        <td className="px-3 py-3 text-xs">
                          {files.length === 0 ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <div className="flex flex-col gap-1">
                              {files.slice(0, 2).map((f) => (
                                <Link
                                  key={f.id}
                                  href={`/docs/${f.id}?returnTo=${encodeURIComponent('/finance')}`}
                                  className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline truncate max-w-[160px]"
                                >
                                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                                  <span className="truncate">{f.title}</span>
                                </Link>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                isLoading={saving}
                                onClick={() => saveEdit(p.id)}
                              >
                                <Check className="h-3 w-3 mr-1" /> Simpan
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs"
                                onClick={() => setEditingId(null)}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {(isAdmin || budget >= 0) && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2.5 text-xs gap-1"
                                  onClick={() => startEdit(p)}
                                >
                                  <Pencil className="h-3 w-3" /> Catat Termin
                                </Button>
                              )}
                              <Link
                                href={`/projects/${p.id}`}
                                className="inline-flex items-center rounded border px-2 py-1 text-xs hover:bg-accent"
                                title="Buka Detail Proyek"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rekap Spreadsheet RAB & Cashflow (.xlsx) */}
      <Card className="shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Semua Dokumen Spreadsheet RAB &amp; Cashflow ({allSpreadsheets.length})
            </span>
            <Link href="/docs" className="text-xs font-medium text-primary hover:underline">
              Kelola di Dokumen
            </Link>
          </CardTitle>
          <CardDescription>
            Buka langsung spreadsheet RAB, BOQ material, atau laporan cashflow di workspace ini
          </CardDescription>
        </CardHeader>
        <CardContent>
          {allSpreadsheets.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">
              Belum ada file `.xlsx` RAB atau cashflow di workspace.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {allSpreadsheets.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/docs/${doc.id}?returnTo=${encodeURIComponent('/finance')}`}
                  className="flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-xs hover:border-primary/50 transition-colors"
                >
                  <span className="flex items-center gap-2 font-medium truncate">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="truncate">{doc.title}</span>
                  </span>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    v{doc.version}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

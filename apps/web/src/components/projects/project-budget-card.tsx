'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useUpdateProject } from '@/hooks/use-projects'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { resolveVerticalMode } from '@/lib/vertical-presets'
import type { Project } from '@/lib/api/projects'

function parseRupiah(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = typeof val === 'number' ? val : Number(val)
  return Number.isFinite(num) ? num : null
}

function formatIdr(amount: number | null): string {
  if (amount === null) return 'Belum diatur'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function ProjectBudgetCard({ project }: { project: Project }) {
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const isConstruction = resolveVerticalMode(currentWorkspace?.industry) === 'construction'
  const updateProject = useUpdateProject(project.id)

  const budget = parseRupiah(project.budgetAmount)
  const billed = parseRupiah(project.billedAmount)

  const [editing, setEditing] = useState(false)
  const [budgetInput, setBudgetInput] = useState(budget !== null ? String(budget) : '')
  const [billedInput, setBilledInput] = useState(billed !== null ? String(billed) : '')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    setBudgetInput(budget !== null ? String(budget) : '')
    setBilledInput(billed !== null ? String(billed) : '')
  }, [budget, billed])

  const hasData = budget !== null || billed !== null
  if (!isConstruction && !hasData && !editing) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p className="text-sm font-medium">RAB &amp; Termin Proyek</p>
            <p className="text-xs text-muted-foreground">
              Catat total nilai kontrak/RAB dan termin yang sudah ditagihkan ke klien.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Atur Nilai RAB
          </Button>
        </CardContent>
      </Card>
    )
  }

  const remaining = budget !== null ? budget - (billed ?? 0) : null
  const pct =
    budget !== null && budget > 0 && billed !== null
      ? Math.round((billed / budget) * 100)
      : null
  const isOverBudget = remaining !== null && remaining < 0

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    const nextBudget = budgetInput.trim() === '' ? undefined : Number(budgetInput)
    const nextBilled = billedInput.trim() === '' ? undefined : Number(billedInput)

    if (
      (nextBudget !== undefined && (!Number.isFinite(nextBudget) || nextBudget < 0)) ||
      (nextBilled !== undefined && (!Number.isFinite(nextBilled) || nextBilled < 0))
    ) {
      setErrorMsg('Nilai RAB dan termin harus angka positif.')
      return
    }

    try {
      await updateProject.mutateAsync({
        ...(nextBudget !== undefined ? { budgetAmount: Math.round(nextBudget) } : {}),
        ...(nextBilled !== undefined ? { billedAmount: Math.round(nextBilled) } : {}),
      })
      setEditing(false)
    } catch {
      setErrorMsg('Gagal menyimpan nilai RAB & termin.')
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-base">RAB &amp; Termin Proyek</CardTitle>
          <p className="text-xs text-muted-foreground">
            Rekap nilai kontrak RAB dan realisasi penagihan termin.
          </p>
        </div>
        {!editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Edit RAB
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {editing ? (
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="project-budget-input" className="text-xs font-medium">
                  Nilai RAB / Kontrak (Rp)
                </label>
                <Input
                  id="project-budget-input"
                  type="number"
                  min={0}
                  step={1000}
                  placeholder="250000000"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="project-billed-input" className="text-xs font-medium">
                  Termin Ditagihkan (Rp)
                </label>
                <Input
                  id="project-billed-input"
                  type="number"
                  min={0}
                  step={1000}
                  placeholder="75000000"
                  value={billedInput}
                  onChange={(e) => setBilledInput(e.target.value)}
                />
              </div>
            </div>
            {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" isLoading={updateProject.isPending}>
                Simpan RAB
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditing(false)
                  setErrorMsg(null)
                }}
              >
                Batal
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Nilai RAB</p>
                <p className="text-lg font-semibold tabular-nums">{formatIdr(budget)}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Termin Ditagihkan</p>
                <p className="text-lg font-semibold tabular-nums">{formatIdr(billed)}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">
                  {isOverBudget ? 'Melebihi RAB' : 'Sisa Nilai RAB'}
                </p>
                <p
                  className={`text-lg font-semibold tabular-nums ${
                    isOverBudget ? 'text-destructive' : ''
                  }`}
                >
                  {remaining === null ? '—' : formatIdr(Math.abs(remaining))}
                </p>
              </div>
            </div>
            {pct !== null && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Progres Penagihan Termin</span>
                  <span className="tabular-nums font-medium">{pct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full transition-all ${
                      isOverBudget ? 'bg-destructive' : 'bg-primary'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

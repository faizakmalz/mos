'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useCreateWorkspace, useWorkspaces } from '@/hooks/use-workspace'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/ui/form-field'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { getApiErrorMessage } from '@/lib/api/error'
import { Spinner } from '@/components/ui/spinner'

const schema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, 'Only lowercase letters, numbers, and dashes').max(50),
  industry: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

export default function NewWorkspacePage() {
  const create = useCreateWorkspace()
  const router = useRouter()
  const { data: workspaces, isLoading } = useWorkspaces()
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  // If the user already has workspaces, don't force them to create a new one.
  useEffect(() => {
    if (!isLoading && workspaces && workspaces.length > 0) {
      router.replace('/dashboard')
    }
  }, [isLoading, workspaces, router])

  if (!isLoading && workspaces && workspaces.length > 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/40">
        <Spinner size="lg" />
      </div>
    )
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const slug = e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
    setValue('slug', slug)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40">
      <Card className="w-full max-w-md mx-4">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Create your workspace</CardTitle>
          <CardDescription>Set up your organization in ManagementOS</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => create.mutate(d))} className="space-y-4">
            <FormField label="Workspace name" error={errors.name?.message} required>
              <Input
                placeholder="Acme Corp"
                {...register('name')}
                onChange={(e) => { register('name').onChange(e); handleNameChange(e) }}
              />
            </FormField>
            <FormField label="Slug" error={errors.slug?.message} hint="Used in URLs — lowercase letters, numbers, dashes only" required>
              <Input placeholder="acme-corp" {...register('slug')} />
            </FormField>
            <FormField label="Industry">
              <Input placeholder="Technology, Education, Finance..." {...register('industry')} />
            </FormField>
            {create.error && (
              <p className="text-sm text-destructive">{getApiErrorMessage(create.error)}</p>
            )}
            <Button type="submit" className="w-full" isLoading={create.isPending}>
              Create Workspace
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

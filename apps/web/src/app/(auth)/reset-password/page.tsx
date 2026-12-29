'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Link from 'next/link'
import { useResetPassword, getApiErrorMessage } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/ui/form-field'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'

const schema = z
  .object({
    email: z.string().email('Enter a valid email'),
    token: z.string().min(1, 'Reset token is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your password'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

function ResetPasswordForm() {
  const searchParams = useSearchParams()
  const reset = useResetPassword()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: searchParams.get('email') ?? '',
      token: searchParams.get('token') ?? '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle>Set a new password</CardTitle>
        <CardDescription>Enter your new password below</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit((d) =>
            reset.mutate({ email: d.email, token: d.token, newPassword: d.newPassword }),
          )}
          className="space-y-4"
        >
          <FormField label="Email" htmlFor="email" error={errors.email?.message} required>
            <Input
              id="email"
              type="email"
              placeholder="you@company.com"
              {...register('email')}
              error={errors.email?.message}
            />
          </FormField>
          <FormField label="Reset token" htmlFor="token" error={errors.token?.message} required>
            <Input id="token" placeholder="Reset token" {...register('token')} error={errors.token?.message} />
          </FormField>
          <FormField
            label="New password"
            htmlFor="newPassword"
            error={errors.newPassword?.message}
            required
          >
            <Input
              id="newPassword"
              type="password"
              placeholder="Min. 8 characters"
              {...register('newPassword')}
              error={errors.newPassword?.message}
            />
          </FormField>
          <FormField
            label="Confirm password"
            htmlFor="confirmPassword"
            error={errors.confirmPassword?.message}
            required
          >
            <Input
              id="confirmPassword"
              type="password"
              placeholder="Repeat password"
              {...register('confirmPassword')}
              error={errors.confirmPassword?.message}
            />
          </FormField>
          {reset.error && (
            <p className="text-sm text-destructive" role="alert">
              {getApiErrorMessage(reset.error)}
            </p>
          )}
          <Button type="submit" className="w-full" isLoading={reset.isPending}>
            Reset password
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center">
        <Link href="/login" className="text-sm text-muted-foreground hover:text-primary">
          Back to login
        </Link>
      </CardFooter>
    </Card>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Spinner className="mx-auto" />}>
      <ResetPasswordForm />
    </Suspense>
  )
}

'use client'

import { useActionState } from 'react'
import { z } from 'zod'
import { cn } from '@/lib/utils'

const profileSchema = z.object({
  handle: z
    .string()
    .min(1, 'Handle is required')
    .max(40, 'Handle must be 40 characters or fewer')
    .regex(
      /^[a-z0-9][a-z0-9\-]*[a-z0-9]$|^[a-z0-9]{1,2}$/,
      'Handle may only contain lowercase letters, numbers, and hyphens',
    ),
  fullName: z.string().max(100, 'Name must be 100 characters or fewer').optional(),
  bio: z.string().max(500, 'Bio must be 500 characters or fewer').optional(),
  university: z.string().max(100).optional(),
  gradYear: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : null))
    .refine((v) => v === null || (v >= 1950 && v <= 2040), 'Invalid graduation year'),
  country: z.string().length(2, 'Must be a 2-letter country code').optional().or(z.literal('')),
})

interface ProfileFormState {
  success?: boolean
  error?: string
  fieldErrors?: Partial<Record<string, string[]>>
}

interface ProfileSettingsFormProps {
  initialData: {
    handle: string
    fullName: string
    bio: string
    university: string
    gradYear: number | null
    country: string
  }
}

async function updateProfile(
  _prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const raw = {
    handle: formData.get('handle'),
    fullName: formData.get('fullName'),
    bio: formData.get('bio'),
    university: formData.get('university'),
    gradYear: formData.get('gradYear'),
    country: formData.get('country'),
  }

  const parsed = profileSchema.safeParse(raw)
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  // Call the PATCH /api/profile route
  const response = await fetch('/api/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(parsed.data),
  })

  if (response.status === 409) {
    return { error: 'That handle is already taken. Please choose a different one.' }
  }

  if (!response.ok) {
    const body = (await response.json()) as { error?: string }
    return { error: body.error ?? 'Failed to save changes. Please try again.' }
  }

  return { success: true }
}

export function ProfileSettingsForm({ initialData }: ProfileSettingsFormProps) {
  const [state, action, pending] = useActionState(updateProfile, {})

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.success && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          Profile saved successfully.
        </div>
      )}
      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {state.error}
        </div>
      )}

      <Field
        label="Handle"
        name="handle"
        defaultValue={initialData.handle}
        required
        hint="Your unique public URL: codexcampus.com/@handle"
        error={state.fieldErrors?.['handle']?.[0]}
        pattern="^[a-z0-9][a-z0-9\-]*[a-z0-9]$|^[a-z0-9]{1,2}$"
      />
      <Field
        label="Full name"
        name="fullName"
        defaultValue={initialData.fullName}
        error={state.fieldErrors?.['fullName']?.[0]}
      />
      <Field
        label="Bio"
        name="bio"
        defaultValue={initialData.bio}
        multiline
        maxLength={500}
        error={state.fieldErrors?.['bio']?.[0]}
      />
      <Field
        label="University"
        name="university"
        defaultValue={initialData.university}
        error={state.fieldErrors?.['university']?.[0]}
      />
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Graduation year"
          name="gradYear"
          type="number"
          defaultValue={initialData.gradYear?.toString() ?? ''}
          placeholder="2024"
          error={state.fieldErrors?.['gradYear']?.[0]}
        />
        <Field
          label="Country code"
          name="country"
          defaultValue={initialData.country}
          placeholder="IN"
          maxLength={2}
          hint="ISO 3166-1 alpha-2 (e.g. IN, US, GB)"
          error={state.fieldErrors?.['country']?.[0]}
        />
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={pending}
          className={cn(
            'bg-brand-600 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors',
            'hover:bg-brand-700 focus-visible:outline-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2',
            'disabled:cursor-not-allowed disabled:opacity-60',
          )}
        >
          {pending ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}

interface FieldProps {
  label: string
  name: string
  defaultValue?: string
  type?: string
  required?: boolean
  multiline?: boolean
  hint?: string
  error?: string
  placeholder?: string
  maxLength?: number
  pattern?: string
}

function Field({
  label,
  name,
  defaultValue = '',
  type = 'text',
  required,
  multiline,
  hint,
  error,
  placeholder,
  maxLength,
  pattern,
}: FieldProps) {
  const id = `field-${name}`
  const errorId = error ? `${id}-error` : undefined
  const hintId = hint ? `${id}-hint` : undefined

  const sharedProps = {
    id,
    name,
    defaultValue,
    required,
    placeholder,
    maxLength,
    pattern,
    'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': error ? (true as const) : undefined,
    className: cn(
      'block w-full rounded-lg border px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted',
      'focus:outline-none focus:ring-2 focus:ring-brand-500',
      'transition-colors',
      error ? 'border-error' : 'border-border-default hover:border-border-strong',
    ),
  }

  return (
    <div>
      <label htmlFor={id} className="text-text-primary mb-1.5 block text-sm font-medium">
        {label}
        {required && (
          <span className="text-error ml-0.5" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {multiline ? <textarea rows={3} {...sharedProps} /> : <input type={type} {...sharedProps} />}
      {hint && (
        <p id={hintId} className="text-text-muted mt-1 text-xs">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-error mt-1 text-xs">
          {error}
        </p>
      )}
    </div>
  )
}
